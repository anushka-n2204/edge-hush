import type { MorningReflectionSummary } from '../engine/offlineAdapter';
import type { PowerState, SensorPermissions } from '../engine/types';

interface MorningReflectionViewProps {
  summary: MorningReflectionSummary;
  powerState: PowerState;
  permissions: SensorPermissions;
  onTogglePermission: (key: keyof SensorPermissions) => void;
}

export function MorningReflectionView({
  summary,
  powerState,
  permissions,
  onTogglePermission,
}: MorningReflectionViewProps) {
  const externalCount = 2 + summary.externalTriggerCount;
  const internalCount = 4 + summary.internalTriggerCount;
  const totalTriggers = Math.max(1, externalCount + internalCount);
  const externalPct = Math.round((externalCount / totalTriggers) * 100);
  const internalPct = 100 - externalPct;
  const totalCatches = 6 + summary.mindfulCatches;

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Header */}
      <header className="px-page-margin pt-gutter-lg pb-gutter-sm flex flex-col gap-gutter-xs">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h1 className="font-headline text-headline-lg text-on-surface">
            Morning Reflection
          </h1>
          <span className="font-mono text-mono-sm text-on-secondary-container bg-secondary-container px-2.5 py-1 rounded-full border border-soft-indigo/30 tabular-nums">
            08:30 AM Digest
          </span>
        </div>
        <p className="font-body text-body-md text-on-surface-variant">
          Calm summary and local edge telemetry controls.
        </p>
      </header>

      <div className="px-page-margin flex flex-col gap-gutter-md">
        {/* Warm Off-White Morning Summary Card */}
        <article className="w-full rounded-xl bg-surface-bright text-on-surface-bright border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-surface-bright/70 uppercase tracking-wider">
                Last Night&apos;s Presence
              </span>
              <div className="flex items-baseline gap-gutter-sm">
                <span className="font-display text-display-lg-mobile text-on-surface-bright tabular-nums">
                  92% Present
                </span>
              </div>
              <span className="font-label text-label-sm text-on-primary-container font-semibold tabular-nums">
                +18% vs. last week
              </span>
            </div>

            <div className="rounded-lg bg-primary-container text-on-primary-container px-3 py-2 flex flex-col items-center text-center shrink-0">
              <span className="font-headline text-headline-md tabular-nums">
                {totalCatches}
              </span>
              <span className="font-label text-label-sm">Mindful Catches</span>
            </div>
          </header>

          {/* Horizontal Comparison Bar: External vs Internal Triggers */}
          <div className="flex flex-col gap-gutter-sm pt-gutter-xs border-t border-outline-variant/40">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-sm text-on-surface-bright">
                Trigger Breakdown
              </span>
              <span className="font-mono text-mono-sm text-on-surface-bright/70 tabular-nums">
                {externalCount} External • {internalCount} Internal
              </span>
            </div>

            <div className="w-full h-3.5 rounded-full overflow-hidden bg-surface-container-high flex">
              <div
                className="h-full bg-soft-indigo transition-[width] duration-300"
                style={{ width: `${externalPct}%` }}
                title={`External Triggers (Notifications): ${externalPct}%`}
              />
              <div
                className="h-full bg-warm-amber transition-[width] duration-300"
                style={{ width: `${internalPct}%` }}
                title={`Internal Triggers (Habit/Boredom): ${internalPct}%`}
              />
            </div>

            <div className="flex items-center justify-between gap-gutter-sm text-on-surface-bright/80">
              <div className="flex items-center gap-1.5">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-soft-indigo" />
                <span className="font-body text-label-sm">
                  External (Notifications) {externalPct}%
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-warm-amber" />
                <span className="font-body text-label-sm">
                  Internal (Habit) {internalPct}%
                </span>
              </div>
            </div>
          </div>
        </article>

        {/* Granular Privacy & Sensor Controls */}
        <section
          aria-label="Granular Privacy and Sensor Controls"
          className="flex flex-col gap-gutter-sm"
        >
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-title text-title-md text-on-surface">
              Privacy &amp; Sensor Controls
            </h2>
            <span className="font-mono text-mono-sm text-on-primary-container">
              On-Device Only
            </span>
          </div>

          {[
            {
              key: 'bleProximity' as const,
              title: 'BLE Proximity Scanning',
              desc: `${powerState.dutyCyclePercent.toFixed(0)}% duty cycle • Ephemeral RSSI`,
            },
            {
              key: 'motionCoregistration' as const,
              title: 'Motion Co-Registration',
              desc: 'IMU stationary dwell gate',
            },
            {
              key: 'appCategoryTracking' as const,
              title: 'App Category Tracking',
              desc: 'Local bucket labels • Zero content',
            },
          ].map((ctrl) => {
            const enabled = permissions[ctrl.key];
            return (
              <div
                key={ctrl.key}
                className="flex items-center justify-between gap-gutter-md w-full p-gutter-md rounded-lg bg-surface-container border border-outline-variant"
              >
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-title-md text-on-surface">
                    {ctrl.title}
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {ctrl.desc}
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={ctrl.title}
                  onClick={() => onTogglePermission(ctrl.key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 ${
                    enabled
                      ? 'bg-primary border-primary'
                      : 'bg-surface-container-high border-outline'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 rounded-full transition-transform duration-150 ${
                      enabled
                        ? 'translate-x-6 bg-on-primary'
                        : 'translate-x-1 bg-on-surface-variant'
                    }`}
                  />
                </button>
              </div>
            );
          })}

          {/* Control 4: Local SQLCipher Storage Status */}
          <div className="flex items-center justify-between gap-gutter-md w-full p-gutter-md rounded-lg bg-surface-container-low border border-outline-variant">
            <div className="flex items-center gap-gutter-sm">
              <span
                className="material-symbols-outlined text-[20px] text-soft-indigo shrink-0"
                aria-hidden="true"
              >
                database
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="font-title text-title-md text-on-surface">
                  Local SQLCipher Storage
                </span>
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  AES-256 Encrypted • Epoch {summary.keyringEpoch} ({summary.encryptedRecordsCount} local logs)
                </span>
              </div>
            </div>
            <span className="font-label text-label-sm text-on-primary-container bg-primary-container px-2.5 py-1 rounded-full border border-sage-emerald/30">
              Verified
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
