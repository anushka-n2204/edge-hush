export type AppCategory = 'COMMUNICATION' | 'SOCIAL_FEED' | 'UTILITY' | 'OTHER';

export type TriggerCategory =
  | 'NOTIFICATION'
  | 'BOREDOM'
  | 'HABIT'
  | 'EXTERNAL_PANIC';

/**
 * 0: Silent Pass-Through
 * 1: Subtle Haptic "Breath" Pulse
 * 2: Mindful Friction Overlay
 * 3: Companion Presence Ring Pulse
 */
export type InterventionArm = 0 | 1 | 2 | 3;

export type PowerMode =
  | 'DEEP_SLEEP'
  | 'AMBIENT_BASELINE'
  | 'SOCIAL_CANDIDATE'
  | 'ACTIVE_PACT_SESSION'
  | 'BATTERY_SAVER_DEGRADED';

export interface SensorPermissions {
  bleProximity: boolean;
  ambientAudioLevel: boolean;
  motionCoregistration: boolean;
  appCategoryTracking: boolean;
}

export interface RawTelemetrySnapshot {
  timestampMs: number;
  screenOn: boolean;
  blePactRssi: number | null; // null if no pact peer in range
  bleNoveltyRatio: number; // 0.0 to 1.0
  stationaryDwellMins: number;
  microUnlocksPast10m: number;
  interUnlockCv: number;
  appSwitchEntropy: number;
  tableGlanceTiltRate: number;
  lastNotifLatencyMs: number;
  foregroundAppCategory: AppCategory;

  // Extended telemetry fields from Sections 2–6
  batteryPercent?: number;
  ambientHumanDeviceCount?: number;
  ambientMotionVariance?: number; // m/s^2
  screenOnDurationSec?: number;
  microUnlocksPast5m?: number;
  historicalUnlockMean?: number;
  historicalUnlockStd?: number;
  bssid?: string;
  pactPeerName?: string;
  protectedWindowActive?: boolean;
  stepOutPassActive?: boolean;
  workOverrideActive?: boolean;
  dayIndex?: number; // Days 1-3 = Cold Start; Days 4+ = Adaptive LinUCB
}

export interface FeatureVector16 {
  blePactRssiEma: number;
  bleAmbientNoveltyRatio: number;
  stationaryDwellMins: number;
  microUnlockCount10m: number;
  interUnlockCv: number;
  appSwitchEntropy5m: number;
  tableGlanceTiltRate: number;
  notifToUnlockLatencyMs: number;
  silentBurstFlag: number; // 0 or 1
  appIsSocialFeed: number; // 0 or 1
  appIsCommunication: number; // 0 or 1
  appIsUtility: number; // 0 or 1
  personalizedZScore: number;
  ambientDeviceDensity: number;
  screenOnDurationNorm: number;
  motionVarianceNorm: number;
  vector: number[];
}

export interface Tier1Evaluation {
  passed: boolean;
  reason: string;
  coPresenceSource: 'PACT_PEER' | 'AMBIENT_CLUSTER' | 'NONE';
  checks: {
    screenOn: boolean;
    coPresence: boolean;
    temporalCoherence: boolean;
    notSuppressed: boolean;
  };
}

export interface PowerState {
  mode: PowerMode;
  bleScanWindowMs: number;
  bleScanIntervalMs: number;
  dutyCyclePercent: number;
  mlEnabled: boolean;
  visualOverlayAllowed: boolean;
  estimatedDailyDrainPercent: number;
}

export interface ArmScoreBreakdown {
  arm: InterventionArm;
  label: string;
  exploitation: number;
  exploration: number;
  ucbScore: number;
}

export interface ExplainabilityTrace {
  tier1Trigger: string;
  tier2Drivers: string[];
  primaryDriver: string;
  modelConfidencePercent: number;
  coldStartMode: boolean;
  degradedBatteryMode: boolean;
  armScores: ArmScoreBreakdown[];
}

export interface ModelPrediction {
  tier1: Tier1Evaluation;
  powerState: PowerState;
  features16: FeatureVector16 | null;
  isPhubbing: boolean;
  confidence: number;
  triggerCategory: TriggerCategory;
  recommendedArm: InterventionArm;
  originalArm: InterventionArm;
  downgradedFromVisual: boolean;
  throttledByColdStart: boolean;
  explainability: ExplainabilityTrace;
  inferenceLatencyMs: number;
}

export interface RewardSignalInput {
  lockedWithin8s: boolean;
  conversationalGestureReturn: boolean;
  dismissedAndScrolledOver30s: boolean;
}
