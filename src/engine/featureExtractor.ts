import type { FeatureVector16, RawTelemetrySnapshot } from './types';

/**
 * Ephemeral fixed-capacity RAM ring buffer (30-second sliding telemetry window).
 */
export class RingBuffer<T> {
  private readonly capacity: number;
  private buffer: T[] = [];

  constructor(capacity = 30) {
    this.capacity = Math.max(1, capacity);
  }

  public push(item: T): void {
    if (this.buffer.length >= this.capacity) {
      this.buffer.shift();
    }
    this.buffer.push(item);
  }

  public items(): readonly T[] {
    return this.buffer;
  }

  public clear(): void {
    this.buffer = [];
  }

  public get length(): number {
    return this.buffer.length;
  }
}

/**
 * Exponential moving average for Pact BLE RSSI (Section 3.1):
 * EMA_t = alpha_ble * RSSI_t + (1 - alpha_ble) * EMA_(t-1), alpha_ble = 0.15
 */
export function updateBleRssiEma(
  prevEma: number | null,
  currentRssi: number | null,
  alphaBle = 0.15
): number | null {
  if (currentRssi === null) {
    return prevEma;
  }
  if (prevEma === null) {
    return currentRssi;
  }
  return alphaBle * currentRssi + (1 - alphaBle) * prevEma;
}

/**
 * Personalized Z-score deviation (Section 3.3):
 * Z_t = (x_t - mu_(d,h)) / max(sigma_(d,h), 0.5)
 */
export function computePersonalizedZScore(
  currentMicroUnlocks: number,
  historicalMean = 2.0,
  historicalStd = 1.0
): number {
  const denom = Math.max(historicalStd, 0.5);
  return (currentMicroUnlocks - historicalMean) / denom;
}

/**
 * Extracts the 16-dimensional feature vector from raw telemetry deltas (Sections 2.2 & 3).
 */
export function extract16Features(
  snapshot: RawTelemetrySnapshot,
  bleRssiEma: number | null
): FeatureVector16 {
  const effectiveRssi = bleRssiEma ?? snapshot.blePactRssi ?? -95;
  const rssiNorm = Math.max(0, Math.min(1, (effectiveRssi + 95) / 50));

  const silentBurstFlag =
    snapshot.lastNotifLatencyMs > 1_800_000 && snapshot.appSwitchEntropy > 1.6
      ? 1
      : 0;

  const appIsSocialFeed = snapshot.foregroundAppCategory === 'SOCIAL_FEED' ? 1 : 0;
  const appIsCommunication =
    snapshot.foregroundAppCategory === 'COMMUNICATION' ? 1 : 0;
  const appIsUtility = snapshot.foregroundAppCategory === 'UTILITY' ? 1 : 0;

  const zScore = computePersonalizedZScore(
    snapshot.microUnlocksPast10m,
    snapshot.historicalUnlockMean ?? 2.0,
    snapshot.historicalUnlockStd ?? 1.0
  );

  const ambientDeviceDensity = Math.min(
    1,
    (snapshot.ambientHumanDeviceCount ?? 0) / 8
  );
  const screenOnDurationNorm = Math.min(
    1,
    (snapshot.screenOnDurationSec ?? 50) / 180
  );
  const motionVarianceNorm = Math.min(
    1,
    (snapshot.ambientMotionVariance ?? 0.01) / 0.1
  );

  const vector = [
    rssiNorm,
    snapshot.bleNoveltyRatio,
    Math.min(1, snapshot.stationaryDwellMins / 30),
    Math.min(1, snapshot.microUnlocksPast10m / 10),
    Math.min(1, snapshot.interUnlockCv / 2),
    Math.min(1, snapshot.appSwitchEntropy / 3.5),
    Math.min(1, snapshot.tableGlanceTiltRate / 4),
    Math.min(1, snapshot.lastNotifLatencyMs / 60000),
    silentBurstFlag,
    appIsSocialFeed,
    appIsCommunication,
    appIsUtility,
    Math.max(-3, Math.min(3, zScore)) / 3,
    ambientDeviceDensity,
    screenOnDurationNorm,
    motionVarianceNorm,
  ];

  return {
    blePactRssiEma: effectiveRssi,
    bleAmbientNoveltyRatio: snapshot.bleNoveltyRatio,
    stationaryDwellMins: snapshot.stationaryDwellMins,
    microUnlockCount10m: snapshot.microUnlocksPast10m,
    interUnlockCv: snapshot.interUnlockCv,
    appSwitchEntropy5m: snapshot.appSwitchEntropy,
    tableGlanceTiltRate: snapshot.tableGlanceTiltRate,
    notifToUnlockLatencyMs: snapshot.lastNotifLatencyMs,
    silentBurstFlag,
    appIsSocialFeed,
    appIsCommunication,
    appIsUtility,
    personalizedZScore: zScore,
    ambientDeviceDensity,
    screenOnDurationNorm,
    motionVarianceNorm,
    vector,
  };
}

/**
 * Extracts the 8-dimensional normalized input vector for Model B: Trigger Classifier MLP.
 */
export function toTriggerMlpInput(features: FeatureVector16): number[] {
  return [
    Math.min(1, features.notifToUnlockLatencyMs / 30000),
    features.silentBurstFlag,
    Math.min(1, features.appSwitchEntropy5m / 3.5),
    Math.min(1, features.tableGlanceTiltRate / 4.0),
    Math.min(1, features.microUnlockCount10m / 10),
    Math.min(1, features.interUnlockCv / 2.0),
    features.appIsSocialFeed,
    Math.max(-1, Math.min(1, features.personalizedZScore / 3)),
  ];
}
