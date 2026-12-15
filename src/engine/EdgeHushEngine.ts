import { evaluatePowerState } from './batterySupervisor';
import {
  RingBuffer,
  extract16Features,
  toTriggerMlpInput,
  updateBleRssiEma,
} from './featureExtractor';
import { ARM_LABELS, DisjointLinUCB } from './linUcb';
import type {
  FeatureVector16,
  InterventionArm,
  ModelPrediction,
  PowerState,
  RawTelemetrySnapshot,
  RewardSignalInput,
  SensorPermissions,
  Tier1Evaluation,
  TriggerCategory,
} from './types';

export const DEFAULT_SENSOR_PERMISSIONS: SensorPermissions = {
  bleProximity: true,
  ambientAudioLevel: false,
  motionCoregistration: true,
  appCategoryTracking: true,
};

/**
 * Edge Hush On-Device Edge Inference Kernel.
 *
 * Cascade:
 * 1. Tier 1 Deterministic Context Gate (zero ML cost when closed)
 * 2. Power & BLE Duty-Cycle Supervisor (<1.5% daily budget, <20% battery fallback)
 * 3. 30-second RAM Ring Buffer + 16-dimensional Feature Extractor
 * 4. Model A (GBDT Phubbing Scorer) + Model B (Trigger Attribution MLP)
 * 5. Disjoint LinUCB Bandit Arbitration (with Days 1-3 Cold-Start guard)
 */
export class EdgeHushEngine {
  public static readonly PHUBBING_THRESHOLD = 0.68;
  public static readonly COLD_START_MAX_DAYS = 3;
  public static readonly COLD_START_SESSION_CAP = 2;

  private readonly linUcb: DisjointLinUCB;
  private readonly ringBuffer: RingBuffer<RawTelemetrySnapshot>;
  private bleRssiEma: number | null = null;
  private sessionInterventionsCount = 0;
  private permissions: SensorPermissions;

  constructor(permissions: Partial<SensorPermissions> = {}) {
    this.linUcb = new DisjointLinUCB(4, 0.25);
    this.ringBuffer = new RingBuffer<RawTelemetrySnapshot>(30);
    this.permissions = { ...DEFAULT_SENSOR_PERMISSIONS, ...permissions };
  }

  public setPermissions(next: Partial<SensorPermissions>): void {
    this.permissions = { ...this.permissions, ...next };
  }

  public getPermissions(): SensorPermissions {
    return { ...this.permissions };
  }

  public resetSession(): void {
    this.sessionInterventionsCount = 0;
    this.bleRssiEma = null;
    this.ringBuffer.clear();
  }

  public getBandit(): DisjointLinUCB {
    return this.linUcb;
  }

  /**
   * Tier 1 Deterministic Context Gate (Blueprint Section 2.1).
   * Evaluates instantly; prevents waking heavier ML models when false.
   */
  public evaluateTier1Gate(snapshot: RawTelemetrySnapshot): Tier1Evaluation {
    const notSuppressed =
      !snapshot.protectedWindowActive &&
      !snapshot.stepOutPassActive &&
      !snapshot.workOverrideActive;

    const screenOn = snapshot.screenOn;

    const pactInRange =
      this.permissions.bleProximity &&
      snapshot.blePactRssi !== null &&
      snapshot.blePactRssi > -82;

    const ambientClusterInRange =
      this.permissions.bleProximity &&
      (snapshot.ambientHumanDeviceCount ?? 2) >= 2 &&
      snapshot.bleNoveltyRatio > 0.1 &&
      snapshot.bleNoveltyRatio < 0.4;

    const coPresence = pactInRange || ambientClusterInRange;
    const temporalCoherence =
      !this.permissions.motionCoregistration || snapshot.stationaryDwellMins >= 2.0;

    const coPresenceSource: Tier1Evaluation['coPresenceSource'] = pactInRange
      ? 'PACT_PEER'
      : ambientClusterInRange
        ? 'AMBIENT_CLUSTER'
        : 'NONE';

    const passed = notSuppressed && screenOn && coPresence && temporalCoherence;

    let reason = 'Social co-presence verified';
    if (!notSuppressed) {
      reason = snapshot.stepOutPassActive
        ? 'Suppressed: Step-Out Pass active (5 min pause)'
        : snapshot.workOverrideActive
          ? 'Suppressed: Work / On-Call Override active'
          : 'Suppressed: Protected calendar/sleep window';
    } else if (!screenOn) {
      reason = 'Screen OFF — Deep Sleep / Ambient Baseline';
    } else if (!coPresence) {
      reason = this.permissions.bleProximity
        ? 'No Pact peer (>-82 dBm) or stable social BLE cluster'
        : 'BLE Proximity sensor toggled off by user';
    } else if (!temporalCoherence) {
      reason = 'Stationary dwell < 120s (likely solo walking or transit)';
    }

    return {
      passed,
      reason,
      coPresenceSource,
      checks: {
        screenOn,
        coPresence,
        temporalCoherence,
        notSuppressed,
      },
    };
  }

  /**
   * Executes full Tier 1 -> Power -> Tier 2 -> LinUCB inference cascade.
   */
  public evaluate(snapshot: RawTelemetrySnapshot): ModelPrediction {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

    this.ringBuffer.push(snapshot);
    this.bleRssiEma = updateBleRssiEma(
      this.bleRssiEma,
      this.permissions.bleProximity ? snapshot.blePactRssi : null
    );

    const tier1 = this.evaluateTier1Gate(snapshot);
    const powerState: PowerState = evaluatePowerState(snapshot, tier1.passed);
    const dayIndex = snapshot.dayIndex ?? 5;
    const isColdStart = dayIndex <= EdgeHushEngine.COLD_START_MAX_DAYS;
    const isDegradedBattery = powerState.mode === 'BATTERY_SAVER_DEGRADED';

    if (!tier1.passed) {
      return this.buildBypassPrediction(
        tier1,
        powerState,
        isColdStart,
        isDegradedBattery,
        t0
      );
    }

    const features16 = extract16Features(snapshot, this.bleRssiEma);

    // Budget-aware <20% battery fallback (Section 4.4):
    // Disables Tier 2 ML and falls back to single-variable deterministic heuristic.
    if (!powerState.mlEnabled) {
      return this.buildDegradedBatteryPrediction(
        snapshot,
        tier1,
        powerState,
        features16,
        isColdStart,
        t0
      );
    }

    const { confidence, drivers } = this.runModelAGbdt(snapshot, features16);
    const isPhubbing = confidence >= EdgeHushEngine.PHUBBING_THRESHOLD;
    const triggerCategory = this.runModelBTriggerMlp(snapshot, features16);

    const contextVector = this.buildBanditContext(features16);
    const { bestArm: rawSelectedArm, scores } = this.linUcb.selectArm(
      contextVector,
      {
        alphaOverride: isColdStart ? 0.0 : undefined,
        allowedArms: isPhubbing ? [1, 2, 3] : [0],
      }
    );

    let recommendedArm: InterventionArm = isPhubbing ? rawSelectedArm : 0;
    let throttledByColdStart = false;

    if (
      isColdStart &&
      recommendedArm !== 0 &&
      this.sessionInterventionsCount >= EdgeHushEngine.COLD_START_SESSION_CAP
    ) {
      recommendedArm = 0;
      throttledByColdStart = true;
    }

    if (recommendedArm !== 0) {
      this.sessionInterventionsCount += 1;
    }

    const tier1Trigger = this.describeTier1Trigger(snapshot, tier1);
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();

    return {
      tier1,
      powerState,
      features16,
      isPhubbing,
      confidence,
      triggerCategory,
      recommendedArm,
      originalArm: rawSelectedArm,
      downgradedFromVisual: false,
      throttledByColdStart,
      explainability: {
        tier1Trigger,
        tier2Drivers: drivers,
        primaryDriver: this.describeTriggerDriver(triggerCategory, snapshot),
        modelConfidencePercent: Math.round(confidence * 100),
        coldStartMode: isColdStart,
        degradedBatteryMode: false,
        armScores: scores,
      },
      inferenceLatencyMs: Math.max(0.4, Number((t1 - t0).toFixed(2))),
    };
  }

  /**
   * Feeds 90-second post-nudge behavioral feedback into LinUCB covariance matrices.
   */
  public recordInterventionFeedback(
    snapshot: RawTelemetrySnapshot,
    arm: InterventionArm,
    signal: RewardSignalInput
  ): number {
    const features16 = extract16Features(snapshot, this.bleRssiEma);
    const context = this.buildBanditContext(features16);
    const reward = DisjointLinUCB.computeReward(signal);
    this.linUcb.update(arm, context, reward);
    return reward;
  }

  public getRingBufferSize(): number {
    return this.ringBuffer.length;
  }

  public getSessionInterventionsCount(): number {
    return this.sessionInterventionsCount;
  }

  private buildBanditContext(features: FeatureVector16): number[] {
    return [
      1.0,
      Math.min(1, features.microUnlockCount10m / 5.0),
      Math.min(1.5, features.interUnlockCv),
      Math.min(1, features.appSwitchEntropy5m / 3.0),
    ];
  }

  private runModelAGbdt(
    snapshot: RawTelemetrySnapshot,
    features: FeatureVector16
  ): { confidence: number; drivers: string[] } {
    let score = 0.0;
    const drivers: string[] = [];

    if (features.microUnlockCount10m >= 3) {
      score += 0.35;
      drivers.push(
        `Rapid micro-unlocks (${features.microUnlockCount10m} unlocks in 10m)`
      );
    }
    if (features.interUnlockCv < 0.35) {
      score += 0.25;
      drivers.push(
        `Robotic unlock cadence (CV = ${features.interUnlockCv.toFixed(2)})`
      );
    }
    if (features.appSwitchEntropy5m > 1.8) {
      score += 0.2;
      drivers.push(
        `High app-switch entropy (H = ${features.appSwitchEntropy5m.toFixed(2)})`
      );
    }
    if (features.tableGlanceTiltRate > 1.2) {
      score += 0.15;
      drivers.push(
        `Table-to-face glance tilt (${features.tableGlanceTiltRate.toFixed(2)} rad/s)`
      );
    }
    if (
      this.permissions.appCategoryTracking &&
      snapshot.foregroundAppCategory === 'SOCIAL_FEED'
    ) {
      score += 0.2;
      drivers.push('Foreground infinite feed engagement');
    }
    if (features.personalizedZScore > 1.5) {
      score += 0.1;
      drivers.push(
        `Personal baseline anomaly (Z = +${features.personalizedZScore.toFixed(1)})`
      );
    }

    if (drivers.length === 0) {
      drivers.push('Baseline usage within mindful range');
    }

    return {
      confidence: Math.min(0.99, Number(score.toFixed(3))),
      drivers,
    };
  }

  private runModelBTriggerMlp(
    snapshot: RawTelemetrySnapshot,
    features: FeatureVector16
  ): TriggerCategory {
    const x = toTriggerMlpInput(features);
    const reactiveNotifLogit = x[0] < 0.067 ? 2.4 : -0.8;
    const boredomLogit = x[2] * 1.9 + x[6] * 0.9;
    const panicLogit = x[3] * 2.1 - (snapshot.lastNotifLatencyMs > 5000 ? 0.5 : 0);
    const habitLogit = x[1] * 1.4 + x[4] * 1.2 + (1 - x[5]) * 0.8;

    const candidates: Array<{ label: TriggerCategory; logit: number }> = [
      { label: 'NOTIFICATION', logit: reactiveNotifLogit },
      { label: 'BOREDOM', logit: boredomLogit },
      { label: 'EXTERNAL_PANIC', logit: panicLogit },
      { label: 'HABIT', logit: habitLogit },
    ];

    candidates.sort((a, b) => b.logit - a.logit);
    return candidates[0].label;
  }

  private buildBypassPrediction(
    tier1: Tier1Evaluation,
    powerState: PowerState,
    isColdStart: boolean,
    isDegradedBattery: boolean,
    t0: number
  ): ModelPrediction {
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      tier1,
      powerState,
      features16: null,
      isPhubbing: false,
      confidence: 0,
      triggerCategory: 'HABIT',
      recommendedArm: 0,
      originalArm: 0,
      downgradedFromVisual: false,
      throttledByColdStart: false,
      explainability: {
        tier1Trigger: tier1.reason,
        tier2Drivers: ['Tier 2 ML bypassed — zero inference power consumed'],
        primaryDriver: 'Inactive (Tier 1 Gate closed)',
        modelConfidencePercent: 0,
        coldStartMode: isColdStart,
        degradedBatteryMode: isDegradedBattery,
        armScores: [0, 1, 2, 3].map((arm) => ({
          arm: arm as InterventionArm,
          label: ARM_LABELS[arm as InterventionArm],
          exploitation: 0,
          exploration: 0,
          ucbScore: 0,
        })),
      },
      inferenceLatencyMs: Math.max(0.05, Number((t1 - t0).toFixed(2))),
    };
  }

  private buildDegradedBatteryPrediction(
    snapshot: RawTelemetrySnapshot,
    tier1: Tier1Evaluation,
    powerState: PowerState,
    features16: FeatureVector16,
    isColdStart: boolean,
    t0: number
  ): ModelPrediction {
    const microUnlocks5m =
      snapshot.microUnlocksPast5m ?? Math.ceil(snapshot.microUnlocksPast10m * 0.65);
    const screenOnSec = snapshot.screenOnDurationSec ?? 50;
    const triggered = microUnlocks5m > 3 && screenOnSec > 45;
    const confidence = triggered ? 0.78 : 0.25;
    const recommendedArm: InterventionArm = triggered ? 1 : 0;
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();

    return {
      tier1,
      powerState,
      features16,
      isPhubbing: triggered,
      confidence,
      triggerCategory: 'HABIT',
      recommendedArm,
      originalArm: triggered ? 2 : 0,
      downgradedFromVisual: triggered,
      throttledByColdStart: false,
      explainability: {
        tier1Trigger: this.describeTier1Trigger(snapshot, tier1),
        tier2Drivers: [
          `Battery < 20% fallback: ${microUnlocks5m} micro-unlocks in 5m, screen on ${screenOnSec}s`,
          'Visual overlays suppressed; downgraded to Haptic Breath Pulse',
        ],
        primaryDriver: 'Battery-saver deterministic heuristic',
        modelConfidencePercent: Math.round(confidence * 100),
        coldStartMode: isColdStart,
        degradedBatteryMode: true,
        armScores: [0, 1, 2, 3].map((arm) => ({
          arm: arm as InterventionArm,
          label: ARM_LABELS[arm as InterventionArm],
          exploitation: arm === 1 && triggered ? 0.78 : 0,
          exploration: 0,
          ucbScore: arm === 1 && triggered ? 0.78 : 0,
        })),
      },
      inferenceLatencyMs: Math.max(0.1, Number((t1 - t0).toFixed(2))),
    };
  }

  private describeTier1Trigger(
    snapshot: RawTelemetrySnapshot,
    tier1: Tier1Evaluation
  ): string {
    if (tier1.coPresenceSource === 'PACT_PEER') {
      const peer = snapshot.pactPeerName ?? "Alex's Pixel";
      return `Co-presence verified via ephemeral BLE pact (${snapshot.blePactRssi} dBm, ${snapshot.stationaryDwellMins.toFixed(0)}m dwell • ${peer})`;
    }
    return `Ambient social cluster verified (${snapshot.ambientHumanDeviceCount ?? 2} nearby devices, novelty ${(snapshot.bleNoveltyRatio * 100).toFixed(0)}%)`;
  }

  private describeTriggerDriver(
    trigger: TriggerCategory,
    snapshot: RawTelemetrySnapshot
  ): string {
    switch (trigger) {
      case 'NOTIFICATION':
        return `Reactive unlock (${snapshot.lastNotifLatencyMs} ms post-notification)`;
      case 'BOREDOM':
        return `Aimless digital foraging (Entropy ${snapshot.appSwitchEntropy.toFixed(2)})`;
      case 'EXTERNAL_PANIC':
        return `Urgent glance tilt (${snapshot.tableGlanceTiltRate.toFixed(2)} rad/s)`;
      case 'HABIT': {
        const mins = Math.round(snapshot.lastNotifLatencyMs / 60000);
        return `Internal Habit (no notifications in ${mins}m)`;
      }
    }
  }
}
