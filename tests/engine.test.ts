import { describe, expect, it } from 'vitest';
import { EdgeHushEngine } from '../src/engine/EdgeHushEngine';
import { evaluatePowerState } from '../src/engine/batterySupervisor';
import {
  RingBuffer,
  computePersonalizedZScore,
  extract16Features,
  toTriggerMlpInput,
  updateBleRssiEma,
} from '../src/engine/featureExtractor';
import { DisjointLinUCB, invertMatrix } from '../src/engine/linUcb';
import {
  SqlCipherOfflineSync,
  hashBssidWithSalt,
} from '../src/engine/offlineAdapter';
import type { RawTelemetrySnapshot } from '../src/engine/types';

function makeSnapshot(
  overrides: Partial<RawTelemetrySnapshot> = {}
): RawTelemetrySnapshot {
  return {
    timestampMs: 1_700_000_000_000,
    screenOn: true,
    blePactRssi: -68,
    bleNoveltyRatio: 0.22,
    stationaryDwellMins: 12,
    microUnlocksPast10m: 5,
    microUnlocksPast5m: 4,
    screenOnDurationSec: 65,
    interUnlockCv: 0.24,
    appSwitchEntropy: 2.2,
    tableGlanceTiltRate: 1.8,
    lastNotifLatencyMs: 1_800_000,
    foregroundAppCategory: 'SOCIAL_FEED',
    batteryPercent: 85,
    ambientHumanDeviceCount: 2,
    dayIndex: 7,
    ...overrides,
  };
}

describe('Tier 1 Deterministic Context Gate', () => {
  it('bypasses ML when screen is off or stationary dwell < 2.0 mins', () => {
    const engine = new EdgeHushEngine();

    const screenOff = engine.evaluate(makeSnapshot({ screenOn: false }));
    expect(screenOff.tier1.passed).toBe(false);
    expect(screenOff.features16).toBeNull();
    expect(screenOff.recommendedArm).toBe(0);

    const walkingSolo = engine.evaluate(
      makeSnapshot({
        stationaryDwellMins: 1.2,
        blePactRssi: null,
        bleNoveltyRatio: 0.85,
      })
    );
    expect(walkingSolo.tier1.passed).toBe(false);
    expect(walkingSolo.features16).toBeNull();
  });

  it('suppresses evaluation during Step-Out Pass, Work Override, or Protected Window', () => {
    const engine = new EdgeHushEngine();

    expect(
      engine.evaluate(makeSnapshot({ stepOutPassActive: true })).tier1.checks
        .notSuppressed
    ).toBe(false);
    expect(
      engine.evaluate(makeSnapshot({ workOverrideActive: true })).tier1.checks
        .notSuppressed
    ).toBe(false);
    expect(
      engine.evaluate(makeSnapshot({ protectedWindowActive: true })).tier1.checks
        .notSuppressed
    ).toBe(false);
  });
});

describe('16-Dimensional Feature Extractor & Ring Buffer', () => {
  it('enforces 30-item RAM ring buffer capacity and computes EMA + 16 features', () => {
    const buffer = new RingBuffer<number>(30);
    for (let i = 0; i < 45; i++) {
      buffer.push(i);
    }
    expect(buffer.length).toBe(30);
    expect(buffer.items()[0]).toBe(15);

    const ema1 = updateBleRssiEma(-70, -60, 0.15);
    expect(ema1).toBeCloseTo(-68.5, 4);

    const z = computePersonalizedZScore(5, 2.0, 0.1);
    expect(z).toBeCloseTo(6.0, 4);

    const f16 = extract16Features(makeSnapshot(), ema1);
    expect(f16.vector).toHaveLength(16);
    expect(toTriggerMlpInput(f16)).toHaveLength(8);
  });
});

describe('Disjoint LinUCB Contextual Bandit', () => {
  it('inverts matrices accurately and computes post-nudge rewards cleanly', () => {
    const m = [
      [2, 0.5],
      [0.5, 3],
    ];
    const inv = invertMatrix(m);
    const id00 = m[0][0] * inv[0][0] + m[0][1] * inv[1][0];
    const id01 = m[0][0] * inv[0][1] + m[0][1] * inv[1][1];
    expect(id00).toBeCloseTo(1.0, 6);
    expect(id01).toBeCloseTo(0.0, 6);

    expect(
      DisjointLinUCB.computeReward({
        lockedWithin8s: true,
        conversationalGestureReturn: true,
        dismissedAndScrolledOver30s: false,
      })
    ).toBeCloseTo(1.5, 4);

    expect(
      DisjointLinUCB.computeReward({
        lockedWithin8s: false,
        conversationalGestureReturn: false,
        dismissedAndScrolledOver30s: true,
      })
    ).toBeCloseTo(-1.2, 4);
  });

  it('adapts arm preference online after positive and negative feedback', () => {
    const bandit = new DisjointLinUCB(4, 0.25);
    const context = [1.0, 0.9, 0.25, 0.7];

    for (let i = 0; i < 8; i++) {
      bandit.update(1, context, -1.2);
      bandit.update(2, context, 1.5);
    }

    const { bestArm } = bandit.selectArm(context, { allowedArms: [1, 2, 3] });
    expect(bestArm).toBe(2);
  });
});

describe('Cold-Start Guard & <20% Battery Degradation', () => {
  it('pins exploration to 0 and caps cold-start interventions at 2 per session', () => {
    const engine = new EdgeHushEngine();
    const snap = makeSnapshot({ dayIndex: 2 });

    const r1 = engine.evaluate(snap);
    const r2 = engine.evaluate(snap);
    const r3 = engine.evaluate(snap);

    expect(r1.explainability.coldStartMode).toBe(true);
    expect(r1.explainability.armScores.every((a) => a.exploration === 0)).toBe(
      true
    );
    expect(r1.recommendedArm).not.toBe(0);
    expect(r2.recommendedArm).not.toBe(0);
    expect(r3.recommendedArm).toBe(0);
    expect(r3.throttledByColdStart).toBe(true);
  });

  it('keeps daily drain < 1.5% and degrades gracefully below 20% battery', () => {
    const normalPower = evaluatePowerState(
      makeSnapshot({ batteryPercent: 80 }),
      true
    );
    expect(normalPower.mode).toBe('ACTIVE_PACT_SESSION');
    expect(normalPower.dutyCyclePercent).toBe(50.0);
    expect(normalPower.estimatedDailyDrainPercent).toBeLessThan(1.5);

    const engine = new EdgeHushEngine();
    const lowBatt = engine.evaluate(
      makeSnapshot({
        batteryPercent: 15,
        microUnlocksPast5m: 4,
        screenOnDurationSec: 60,
      })
    );
    expect(lowBatt.powerState.mode).toBe('BATTERY_SAVER_DEGRADED');
    expect(lowBatt.powerState.dutyCyclePercent).toBe(5.0);
    expect(lowBatt.powerState.mlEnabled).toBe(false);
    expect(lowBatt.isPhubbing).toBe(true);
    expect(lowBatt.recommendedArm).toBe(1);
    expect(lowBatt.downgradedFromVisual).toBe(true);
  });
});

describe('SQLCipher Offline Adapter & Salted BSSID Hashing', () => {
  it('hashes BSSIDs without leaking raw addresses and aggregates reflection counts', async () => {
    const bssid = 'AA:BB:CC:DD:EE:FF';
    const hash1 = await hashBssidWithSalt(bssid, 'salt-1');
    const hash2 = await hashBssidWithSalt(bssid, 'salt-2');

    expect(hash1).toHaveLength(64);
    expect(hash1).not.toBe(hash2);
    expect(hash1).not.toContain('AABBCC');

    const sync = new SqlCipherOfflineSync();
    const snap = sync.captureLocalTelemetry();
    await sync.persistLocalDelta(snap, {
      locationKeyHash: hash1,
      isPhubbing: true,
      recommendedArm: 2,
      triggerCategory: 'HABIT',
    });
    await sync.persistLocalDelta(snap, {
      locationKeyHash: hash1,
      isPhubbing: true,
      recommendedArm: 1,
      triggerCategory: 'NOTIFICATION',
    });
    sync.recordMindfulCatch(5);
    sync.rotateKeyrings();

    const summary = sync.getMorningReflectionSummary();
    expect(summary.keyringEpoch).toBe(2);
    expect(summary.mindfulCatches).toBe(1);
    expect(summary.internalTriggerCount).toBe(1);
    expect(summary.externalTriggerCount).toBe(1);
    expect(summary.encryptedRecordsCount).toBe(2);
  });
});

describe('Ambient Cluster Co-Presence, Sensor Toggles & Session Reset', () => {
  it('activates Tier 1 via ambient BLE cluster when Pact peer is absent', () => {
    const engine = new EdgeHushEngine();
    const res = engine.evaluate(
      makeSnapshot({
        blePactRssi: null,
        ambientHumanDeviceCount: 3,
        bleNoveltyRatio: 0.25,
        stationaryDwellMins: 5,
      })
    );

    expect(res.tier1.passed).toBe(true);
    expect(res.tier1.coPresenceSource).toBe('AMBIENT_CLUSTER');
  });

  it('respects granular BLE, motion, and app-category sensor toggles', () => {
    const engine = new EdgeHushEngine({ bleProximity: false });
    const noBle = engine.evaluate(makeSnapshot());
    expect(noBle.tier1.passed).toBe(false);

    engine.setPermissions({
      bleProximity: true,
      motionCoregistration: false,
      appCategoryTracking: false,
    });
    const noAppOrMotion = engine.evaluate(
      makeSnapshot({ stationaryDwellMins: 0.2, microUnlocksPast10m: 1 })
    );
    expect(noAppOrMotion.tier1.passed).toBe(true);
    expect(noAppOrMotion.explainability.tier2Drivers).not.toContain(
      'Foreground infinite feed engagement'
    );
  });

  it('clears ring buffer and session intervention cap on resetSession', () => {
    const engine = new EdgeHushEngine();
    const coldSnap = makeSnapshot({ dayIndex: 2 });

    engine.evaluate(coldSnap);
    engine.evaluate(coldSnap);
    expect(engine.getSessionInterventionsCount()).toBe(2);
    expect(engine.getRingBufferSize()).toBe(2);

    engine.resetSession();
    expect(engine.getSessionInterventionsCount()).toBe(0);
    expect(engine.getRingBufferSize()).toBe(0);
  });
});
