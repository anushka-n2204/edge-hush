import { useEffect, useRef } from 'react';
import { ARM_LABELS } from '../engine/linUcb';
import type { ModelPrediction, RawTelemetrySnapshot } from '../engine/types';

interface TelemetryLabDrawerProps {
  open: boolean;
  telemetry: RawTelemetrySnapshot;
  prediction: ModelPrediction;
  keyringEpoch: number;
  onClose: () => void;
  onUpdateTelemetry: (patch: Partial<RawTelemetrySnapshot>) => void;
  onRotateKeyring: () => void;
}

const LAB_PRESETS: Array<{ label: string; patch: Partial<RawTelemetrySnapshot> }> = [
  {
    label: 'Dinner Pact (Habit)',
    patch: {
      screenOn: true,
      blePactRssi: -68,
      stationaryDwellMins: 14,
      microUnlocksPast10m: 5,
      microUnlocksPast5m: 4,
      interUnlockCv: 0.24,
      appSwitchEntropy: 2.2,
      tableGlanceTiltRate: 1.8,
      lastNotifLatencyMs: 1_680_000,
      foregroundAppCategory: 'SOCIAL_FEED',
      batteryPercent: 84,
      dayIndex: 6,
      stepOutPassActive: false,
      workOverrideActive: false,
    },
  },
  {
    label: 'Solo Commute (Hold)',
    patch: {
      screenOn: true,
      blePactRssi: null,
      bleNoveltyRatio: 0.86,
      stationaryDwellMins: 0.5,
      batteryPercent: 78,
      stepOutPassActive: false,
      workOverrideActive: false,
    },
  },
  {
    label: 'Battery <20% Fallback',
    patch: {
      screenOn: true,
      blePactRssi: -69,
      stationaryDwellMins: 12,
      microUnlocksPast10m: 6,
      microUnlocksPast5m: 4,
      screenOnDurationSec: 65,
      batteryPercent: 14,
      stepOutPassActive: false,
      workOverrideActive: false,
    },
  },
  {
    label: 'Day 2 Cold Start',
    patch: {
      screenOn: true,
      blePactRssi: -68,
      stationaryDwellMins: 10,
      microUnlocksPast10m: 4,
      batteryPercent: 88,
      dayIndex: 2,
      stepOutPassActive: false,
      workOverrideActive: false,
    },
  },
];

export function TelemetryLabDrawer({
  open,
  telemetry,
  prediction,
  keyringEpoch,
  onClose,
  onUpdateTelemetry,
  onRotateKeyring,
}: TelemetryLabDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="telemetry-lab-title"
      onClose={onClose}
      className="m-auto w-full max-w-md max-h-[90dvh] rounded-2xl bg-surface text-on-surface border border-outline-variant p-5 overflow-y-auto shadow-2xl"
    >
      <div className="flex items-center justify-between border-b border-outline-variant pb-3 mb-4">
        <div>
          <h1
            id="telemetry-lab-title"
            className="font-headline text-title-md text-on-surface"
          >
            Edge Telemetry Injection Lab
          </h1>
          <p className="font-mono text-mono-sm text-on-surface-variant">
            Mode: {prediction.powerState.mode} • {prediction.inferenceLatencyMs}ms
          </p>
        </div>
        <button
          type="button"
          autoFocus
          onClick={onClose}
          aria-label="Close telemetry lab"
          className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-surface-container-high text-on-surface cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            close
          </span>
        </button>
      </div>

      <div className="flex flex-col gap-4 text-xs">
        {/* Scenario Presets */}
        <div>
          <span className="font-label text-label-sm text-on-surface-variant block mb-2">
            Scenario Presets
          </span>
          <div className="grid grid-cols-2 gap-2">
            {LAB_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => onUpdateTelemetry(preset.patch)}
                className="px-2.5 py-2 rounded-md bg-surface-container border border-outline-variant text-left font-label text-label-sm text-on-surface hover:bg-primary-container/50 cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Sliders */}
        <div className="rounded-xl bg-surface-container border border-outline-variant p-3.5 space-y-3">
          <div>
            <div className="flex justify-between mb-1">
              <label htmlFor="lab-rssi" className="font-medium text-on-surface">
                BLE Pact RSSI
              </label>
              <span className="font-mono">{telemetry.blePactRssi ?? 'Off'} dBm</span>
            </div>
            <input
              id="lab-rssi"
              type="range"
              min={-95}
              max={-45}
              value={telemetry.blePactRssi ?? -95}
              onChange={(e) => {
                const v = Number(e.target.value);
                onUpdateTelemetry({ blePactRssi: v <= -94 ? null : v });
              }}
              className="w-full pulse-slider"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <label htmlFor="lab-dwell" className="font-medium text-on-surface">
                Stationary Dwell
              </label>
              <span className="font-mono">
                {telemetry.stationaryDwellMins.toFixed(1)} min
              </span>
            </div>
            <input
              id="lab-dwell"
              type="range"
              min={0}
              max={30}
              step={0.5}
              value={telemetry.stationaryDwellMins}
              onChange={(e) =>
                onUpdateTelemetry({ stationaryDwellMins: Number(e.target.value) })
              }
              className="w-full pulse-slider"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <label htmlFor="lab-unlocks" className="font-medium text-on-surface">
                Micro-Unlocks (10m)
              </label>
              <span className="font-mono">{telemetry.microUnlocksPast10m}</span>
            </div>
            <input
              id="lab-unlocks"
              type="range"
              min={0}
              max={10}
              value={telemetry.microUnlocksPast10m}
              onChange={(e) =>
                onUpdateTelemetry({
                  microUnlocksPast10m: Number(e.target.value),
                  microUnlocksPast5m: Math.ceil(Number(e.target.value) * 0.7),
                })
              }
              className="w-full pulse-slider"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <label htmlFor="lab-battery" className="font-medium text-on-surface">
                Host Battery
              </label>
              <span className="font-mono">{telemetry.batteryPercent ?? 85}%</span>
            </div>
            <input
              id="lab-battery"
              type="range"
              min={5}
              max={100}
              value={telemetry.batteryPercent ?? 85}
              onChange={(e) =>
                onUpdateTelemetry({ batteryPercent: Number(e.target.value) })
              }
              className="w-full pulse-slider"
            />
          </div>
        </div>

        {/* Live LinUCB Arm Scores */}
        <div className="rounded-xl bg-surface-container border border-outline-variant p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-on-surface-variant">
              LinUCB Arm Scores
            </span>
            <span className="font-mono text-mono-sm text-on-primary-container">
              Selected: Arm {prediction.recommendedArm}
            </span>
          </div>
          {prediction.explainability.armScores.map((arm) => (
            <div
              key={arm.arm}
              className={`flex items-center justify-between px-2.5 py-1.5 rounded-md font-mono text-mono-sm ${
                arm.arm === prediction.recommendedArm
                  ? 'bg-primary-container text-on-primary-container'
                  : 'bg-surface-container-low text-on-surface-variant'
              }`}
            >
              <span>
                Arm {arm.arm}: {ARM_LABELS[arm.arm]}
              </span>
              <span>{arm.ucbScore.toFixed(3)}</span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onRotateKeyring}
          className="w-full py-2.5 rounded-md bg-secondary-container text-on-secondary-container border border-soft-indigo/30 font-label text-label-sm cursor-pointer"
        >
          Rotate SQLCipher Keyring (Current Epoch: {keyringEpoch})
        </button>
      </div>
    </dialog>
  );
}
