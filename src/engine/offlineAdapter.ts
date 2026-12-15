import type { InterventionArm, RawTelemetrySnapshot, TriggerCategory } from './types';

export interface IOfflineSignalAdapter {
  captureLocalTelemetry(): RawTelemetrySnapshot;
  persistLocalDelta(
    record: RawTelemetrySnapshot,
    meta?: EncryptedLedgerMeta
  ): Promise<void>;
  rotateKeyrings(): void;
}

export interface EncryptedLedgerMeta {
  locationKeyHash: string;
  isPhubbing: boolean;
  recommendedArm: InterventionArm;
  triggerCategory: TriggerCategory;
}

export interface EncryptedLedgerRecord {
  id: string;
  timestampMs: number;
  locationKeyHash: string;
  foregroundAppCategory: RawTelemetrySnapshot['foregroundAppCategory'];
  isPhubbing: boolean;
  recommendedArm: InterventionArm;
  triggerCategory: TriggerCategory;
  keyringEpoch: number;
}

export interface MorningReflectionSummary {
  coPresentMinutes: number;
  mindfulCatches: number;
  externalTriggerCount: number;
  internalTriggerCount: number;
  encryptedRecordsCount: number;
  keyringEpoch: number;
}

/**
 * Salted SHA-256 BSSID hashing (Section 3.1).
 * Uses Web Crypto API when available, with a deterministic 64-hex fallback for
 * restricted runtimes. Never stores raw BSSID strings or geo coordinates.
 */
export async function hashBssidWithSalt(
  bssid: string,
  deviceSalt: string
): Promise<string> {
  const payload = `${bssid}::${deviceSalt}`;
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const bytes = new TextEncoder().encode(payload);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < payload.length; i++) {
    const code = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (code + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`.repeat(4);
}

/**
 * Local SQLCipher-modeled offline ledger (Sections 1.1, 6.3, & 7.3).
 * Stores zero notification content or raw coordinates, and supports
 * 24-hour keystore salt rotation plus 08:30 AM Morning Reflection summaries.
 */
export class SqlCipherOfflineSync implements IOfflineSignalAdapter {
  private keyringEpoch = 1;
  private deviceSalt = 'enclave-salt-epoch-1';
  private ledger: EncryptedLedgerRecord[] = [];
  private mindfulCatches = 0;
  private coPresentMinutes = 0;

  public captureLocalTelemetry(): RawTelemetrySnapshot {
    return {
      timestampMs: Date.now(),
      screenOn: true,
      blePactRssi: -72,
      bleNoveltyRatio: 0.22,
      stationaryDwellMins: 14.5,
      microUnlocksPast10m: 1,
      interUnlockCv: 0.82,
      appSwitchEntropy: 0.45,
      tableGlanceTiltRate: 0.3,
      lastNotifLatencyMs: 142000,
      foregroundAppCategory: 'UTILITY',
      batteryPercent: 86,
      ambientHumanDeviceCount: 2,
      dayIndex: 6,
    };
  }

  public async persistLocalDelta(
    record: RawTelemetrySnapshot,
    meta?: EncryptedLedgerMeta
  ): Promise<void> {
    const locationKeyHash =
      meta?.locationKeyHash ??
      (await hashBssidWithSalt(record.bssid ?? 'offline-enclave', this.deviceSalt));

    const entry: EncryptedLedgerRecord = {
      id: `sqlcipher-${this.keyringEpoch}-${this.ledger.length + 1}`,
      timestampMs: record.timestampMs,
      locationKeyHash,
      foregroundAppCategory: record.foregroundAppCategory,
      isPhubbing: meta?.isPhubbing ?? false,
      recommendedArm: meta?.recommendedArm ?? 0,
      triggerCategory: meta?.triggerCategory ?? 'HABIT',
      keyringEpoch: this.keyringEpoch,
    };

    this.ledger.push(entry);
    if (this.ledger.length > 200) {
      this.ledger.shift();
    }
  }

  public recordMindfulCatch(coPresentDeltaMins = 2): void {
    this.mindfulCatches += 1;
    this.coPresentMinutes += coPresentDeltaMins;
  }

  public rotateKeyrings(): void {
    this.keyringEpoch += 1;
    this.deviceSalt = `enclave-salt-epoch-${this.keyringEpoch}-${Date.now()}`;
  }

  public getKeyringEpoch(): number {
    return this.keyringEpoch;
  }

  public getLedger(): readonly EncryptedLedgerRecord[] {
    return this.ledger;
  }

  public getMorningReflectionSummary(): MorningReflectionSummary {
    let externalTriggerCount = 0;
    let internalTriggerCount = 0;

    for (const row of this.ledger) {
      if (!row.isPhubbing) continue;
      if (
        row.triggerCategory === 'NOTIFICATION' ||
        row.triggerCategory === 'EXTERNAL_PANIC'
      ) {
        externalTriggerCount += 1;
      } else {
        internalTriggerCount += 1;
      }
    }

    return {
      coPresentMinutes: this.coPresentMinutes,
      mindfulCatches: this.mindfulCatches,
      externalTriggerCount,
      internalTriggerCount,
      encryptedRecordsCount: this.ledger.length,
      keyringEpoch: this.keyringEpoch,
    };
  }
}
