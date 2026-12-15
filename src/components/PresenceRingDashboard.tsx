import { useEffect, useState } from 'react';
import type { ModelPrediction, RawTelemetrySnapshot } from '../engine/types';

interface PresenceRingDashboardProps {
  telemetry: RawTelemetrySnapshot;
  prediction: ModelPrediction;
  presentMinutes: number;
  ringPercent: number;
  onToggleWorkOverride: () => void;
  onToggleStepOutPass: () => void;
  onOpenFrictionPrompt: () => void;
  onOpenTelemetryLab: () => void;
}

export function PresenceRingDashboard({
  telemetry,
  prediction,
  presentMinutes,
  ringPercent,
  onToggleWorkOverride,
  onToggleStepOutPass,
  onOpenFrictionPrompt,
  onOpenTelemetryLab,
}: PresenceRingDashboardProps) {
  const [stepOutSecondsLeft, setStepOutSecondsLeft] = useState(300);

  const overrideOn = Boolean(telemetry.workOverrideActive);
  const stepOutOn = Boolean(telemetry.stepOutPassActive);

  useEffect(() => {
    if (!stepOutOn) {
      setStepOutSecondsLeft(300);
      return;
    }
    const id = window.setInterval(() => {
      setStepOutSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [stepOutOn]);

  const formattedStepOut = `${Math.floor(stepOutSecondsLeft / 60)}:${String(
    stepOutSecondsLeft % 60
  ).padStart(2, '0')}`;

  const circumference = 615.75; // 2 * PI * 98
  const clampedPct = Math.max(0, Math.min(100, ringPercent));
  const strokeDashoffset = circumference * (1 - clampedPct / 100);
  const peerName = telemetry.pactPeerName ?? "Alex's Pixel";
  const rssiLabel =
    telemetry.blePactRssi !== null
      ? `${telemetry.blePactRssi} dBm • ${
          telemetry.blePactRssi > -75 ? '~1.2m away' : '~3.0m away'
        }`
      : 'No Pact peer in range';

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Top Bar: Status Pill & 1-Tap Override */}
      <header className="px-page-margin pt-gutter-lg pb-gutter-sm flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-headline text-title-md text-on-surface tracking-tight">
              Edge Hush
            </span>
            <button
              type="button"
              onClick={onOpenTelemetryLab}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-container-low border border-outline-variant font-mono text-mono-sm text-on-surface-variant hover:text-on-surface cursor-pointer"
              title="Open Edge Telemetry Injection Lab"
            >
              <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                tune
              </span>
              <span>Lab</span>
            </button>
          </div>
          <span
            role="status"
            className="inline-flex items-center gap-gutter-xs px-3 py-1 rounded-full bg-primary-container text-on-primary-container border border-sage-emerald/30 font-label text-label-sm"
          >
            <span
              className="material-symbols-outlined text-[14px]"
              aria-hidden="true"
            >
              verified_user
            </span>
            <span>100% On-Device • 0% Cloud</span>
          </span>
        </div>

        {/* Status Pill + 1-Tap Work / On-Call Override */}
        <div className="rounded-lg bg-surface-container/85 backdrop-blur-md border border-outline-variant px-gutter-md py-3 flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <span
              className={`material-symbols-outlined text-[18px] shrink-0 ${
                overrideOn ? 'text-warm-amber' : 'text-sage-emerald'
              }`}
              aria-hidden="true"
            >
              shield_lock
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-sm text-on-surface">
                {overrideOn ? 'Edge Hush Paused' : 'Edge Hush Active'}
              </span>
              <span className="font-body text-label-sm text-on-surface-variant">
                {overrideOn
                  ? 'On-Call Override Active • Nudges Paused'
                  : 'Work / On-Call Override'}
              </span>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={overrideOn}
            aria-label="Work / On-Call Override"
            onClick={onToggleWorkOverride}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage-emerald ${
              overrideOn
                ? 'bg-tertiary border-warm-amber'
                : 'bg-surface-container-high border-outline'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 rounded-full transition-transform duration-150 ease-out ${
                overrideOn
                  ? 'translate-x-6 bg-on-tertiary'
                  : 'translate-x-1 bg-on-surface-variant'
              }`}
            />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="px-page-margin flex flex-col gap-gutter-lg">
        {/* Hero Element: Additive Presence Ring */}
        <section
          aria-label="Additive Presence Ring"
          className="flex flex-col items-center justify-center py-gutter-md"
        >
          <div className="relative w-64 h-64 flex items-center justify-center">
            <div
              className={`presence-halo absolute inset-4 rounded-full blur-xl pointer-events-none ${
                prediction.recommendedArm === 3
                  ? 'bg-soft-indigo/25'
                  : 'bg-sage-emerald/15'
              }`}
            />

            <svg
              className="w-64 h-64 -rotate-90"
              viewBox="0 0 240 240"
              aria-hidden="true"
            >
              <defs>
                <linearGradient
                  id="presenceGrad"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#10B981" />
                  <stop offset="100%" stopColor="#6366F1" />
                </linearGradient>
              </defs>
              <circle
                cx="120"
                cy="120"
                r="98"
                fill="none"
                stroke="#E9E2D4"
                strokeWidth="14"
              />
              <circle
                cx="120"
                cy="120"
                r="82"
                fill="none"
                stroke="#CDC6B9"
                strokeWidth="1"
                strokeDasharray="4 6"
              />
              <circle
                cx="120"
                cy="120"
                r="98"
                fill="none"
                stroke="url(#presenceGrad)"
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-[stroke-dashoffset] duration-300 ease-out"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-gutter-lg">
              <span className="font-mono text-mono-sm text-on-primary-container uppercase tracking-wider mb-gutter-xs">
                Additive Presence
              </span>
              <div className="flex items-baseline gap-1 tabular-nums">
                <span className="font-display text-display-lg-mobile text-on-surface">
                  {presentMinutes}
                </span>
                <span className="font-headline text-title-md text-on-surface-variant">
                  mins
                </span>
              </div>
              <span className="font-body text-body-md text-on-surface mt-1">
                {prediction.isPhubbing
                  ? 'Gently Paused'
                  : 'Present Tonight'}
              </span>
              <span className="font-label text-label-sm text-on-surface-variant mt-gutter-xs">
                No broken-streak penalties
              </span>
            </div>
          </div>
        </section>

        {/* Active Social Context Card */}
        <article className="w-full rounded-xl bg-surface-container/85 backdrop-blur-md border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <div className="w-10 h-10 rounded-full bg-primary-container border border-sage-emerald/30 flex items-center justify-center shrink-0">
                <span
                  className="material-symbols-outlined text-[20px] text-sage-emerald"
                  aria-hidden="true"
                >
                  bluetooth_connected
                </span>
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-gutter-xs">
                  <span
                    role="status"
                    aria-label={prediction.tier1.passed ? 'Active' : 'Standby'}
                    className={`inline-block w-2 h-2 rounded-full ${
                      prediction.tier1.passed ? 'bg-primary' : 'bg-outline'
                    }`}
                  />
                  <h2 className="font-title text-title-md text-on-surface">
                    {prediction.tier1.passed
                      ? 'Mutual Ambient Mode Active'
                      : 'Ambient Standby Mode'}
                  </h2>
                </div>
                <p className="font-body text-body-md text-on-surface-variant">
                  {telemetry.blePactRssi !== null
                    ? `Paired with ${peerName}`
                    : prediction.tier1.reason}
                </p>
              </div>
            </div>
          </header>

          {/* Local Telemetry Readout */}
          <div className="rounded-md bg-surface-container-low border border-outline-variant px-gutter-md py-2.5 flex items-center justify-between gap-gutter-sm">
            <span className="font-mono text-mono-md text-on-surface tabular-nums">
              {rssiLabel}
            </span>
            <span
              role="status"
              className="inline-flex items-center gap-gutter-xs px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container border border-soft-indigo/30 font-mono text-mono-sm tabular-nums"
            >
              ECDH Local
            </span>
          </div>

          {/* Guilt-free Step-Out Pass & Mindful Friction Trigger */}
          <footer className="flex flex-col gap-gutter-sm">
            <button
              type="button"
              onClick={onToggleStepOutPass}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 rounded-md bg-tertiary-container text-on-tertiary-container border border-warm-amber/30 font-label text-label-lg transition-colors duration-150 ease-out hover:bg-tertiary-container/80 active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-warm-amber"
            >
              <span
                className="material-symbols-outlined text-[18px]"
                aria-hidden="true"
              >
                coffee
              </span>
              <span>
                {stepOutOn
                  ? `Step-Out Active (${formattedStepOut} left) — Tap to End`
                  : 'Step-Out Pass (5 min)'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenFrictionPrompt}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded-md bg-secondary-container/70 text-on-secondary-container border border-soft-indigo/30 font-label text-label-sm transition-colors duration-150 ease-out hover:bg-secondary-container cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-indigo"
            >
              <span
                className="material-symbols-outlined text-[16px]"
                aria-hidden="true"
              >
                self_improvement
              </span>
              <span>
                Inspect Mindful Friction &amp; &ldquo;Why Did I Get This?&rdquo;
              </span>
            </button>
          </footer>
        </article>

        {/* Battery & Privacy Footer Indicator */}
        <footer className="rounded-lg bg-surface-container-low border border-outline-variant px-gutter-md py-3 flex items-center justify-center gap-gutter-sm text-center">
          <span
            className="material-symbols-outlined text-[16px] text-soft-indigo shrink-0"
            aria-hidden="true"
          >
            battery_saver
          </span>
          <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
            &lt; 1.5% Daily Battery ({prediction.powerState.estimatedDailyDrainPercent.toFixed(2)}%) • BLE Duty Cycle:{' '}
            {prediction.powerState.dutyCyclePercent.toFixed(0)}% • GPS Off
          </span>
        </footer>
      </div>
    </div>
  );
}
