import { useEffect, useRef, useState } from 'react';
import type { ModelPrediction } from '../engine/types';

interface MindfulFrictionOverlayProps {
  open: boolean;
  peerName: string;
  prediction: ModelPrediction;
  onClose: () => void;
  onPocketNow: () => void;
  onOneMinuteGlance: () => void;
}

export function MindfulFrictionOverlay({
  open,
  peerName,
  prediction,
  onClose,
  onPocketNow,
  onOneMinuteGlance,
}: MindfulFrictionOverlayProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [whyExpanded, setWhyExpanded] = useState(true);
  const [pocketConfirmed, setPocketConfirmed] = useState(false);
  const [glanceSecondsLeft, setGlanceSecondsLeft] = useState<number | null>(
    null
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
      setPocketConfirmed(false);
      setGlanceSecondsLeft(null);
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (glanceSecondsLeft === null || glanceSecondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setGlanceSecondsLeft((prev) =>
        prev !== null && prev > 0 ? prev - 1 : 0
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [glanceSecondsLeft]);

  const ringCircumference = 56.55; // 2 * PI * 9
  const glanceProgressOffset =
    glanceSecondsLeft !== null
      ? ringCircumference * (1 - glanceSecondsLeft / 60)
      : 16;

  const { features16, explainability } = prediction;
  const microUnlockCount = features16?.microUnlockCount10m ?? 4;
  const zScore = features16?.personalizedZScore ?? 2.1;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="friction-prompt-title"
      onClose={() => {
        if (dialogRef.current) {
          dialogRef.current.returnValue = '';
        }
        onClose();
      }}
      className="m-auto w-full max-w-md min-h-[820px] max-h-[95dvh] rounded-2xl bg-surface text-on-surface border border-outline-variant p-0 overflow-y-auto shadow-2xl"
    >
      <div className="relative min-h-[820px] w-full bg-surface overflow-hidden flex flex-col justify-end">
        {/* Dimmed, Blurred Underlying Social Feed Interface */}
        <div
          aria-hidden="true"
          className="absolute inset-0 p-page-margin flex flex-col gap-gutter-md opacity-30 blur-sm pointer-events-none select-none"
        >
          <div className="flex items-center justify-between py-2 border-b border-outline-variant">
            <span className="font-headline text-title-md text-on-surface">
              Social Feed
            </span>
            <span className="material-symbols-outlined text-[20px] text-on-surface-variant">
              notifications
            </span>
          </div>
          <div className="rounded-lg bg-surface-container p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <div className="w-9 h-9 rounded-full bg-surface-container-high" />
              <div className="flex flex-col gap-1">
                <div className="w-28 h-3 rounded bg-surface-container-high" />
                <div className="w-16 h-2.5 rounded bg-surface-container-high" />
              </div>
            </div>
            <div className="w-full h-36 rounded-md bg-surface-container-high" />
          </div>
          <div className="rounded-lg bg-surface-container p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <div className="w-9 h-9 rounded-full bg-surface-container-high" />
              <div className="flex flex-col gap-1">
                <div className="w-32 h-3 rounded bg-surface-container-high" />
                <div className="w-20 h-2.5 rounded bg-surface-container-high" />
              </div>
            </div>
            <div className="w-full h-24 rounded-md bg-surface-container-high" />
          </div>
        </div>

        {/* Soft Twilight Scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-surface/75 backdrop-blur-md"
        />

        {/* Top Close Action */}
        <div className="relative z-20 flex justify-end px-page-margin pt-gutter-md">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Mindful Friction overlay"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container/90 border border-outline-variant text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Bottom-Sheet Mindful Friction Card + Expandable Transparency Drawer */}
        <div className="relative z-20 px-page-margin pb-gutter-lg pt-gutter-md flex flex-col gap-gutter-md mt-auto">
          <section
            aria-label="Mindful Friction Prompt"
            className="rounded-xl bg-surface-container/95 backdrop-blur-md border border-outline-variant p-gutter-lg flex flex-col items-center text-center gap-gutter-md"
          >
            {/* Gentle Breathing-Wave Visual */}
            <div className="relative w-20 h-20 flex items-center justify-center">
              <div className="breathing-wave absolute inset-0 rounded-full bg-warm-amber/20 border border-warm-amber/40" />
              <div
                className="breathing-wave absolute inset-2.5 rounded-full bg-sage-emerald/20 border border-sage-emerald/40"
                style={{ animationDelay: '600ms' }}
              />
              <div className="relative w-10 h-10 rounded-full bg-surface-container-high border border-outline flex items-center justify-center">
                <span
                  className="material-symbols-outlined text-[20px] text-warm-amber"
                  aria-hidden="true"
                >
                  self_improvement
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <h1
                id="friction-prompt-title"
                className="font-headline text-headline-md text-on-surface text-balance"
              >
                Stepping into the moment?
              </h1>
              <p className="font-body text-body-md text-on-surface-variant text-pretty">
                You&apos;re sharing table space with {peerName.split("'")[0]}.
                Pocket your phone to stay present, or take a quick glance.
              </p>
            </div>

            <div className="w-full grid grid-cols-1 gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                autoFocus
                onClick={() => {
                  setPocketConfirmed(true);
                  onPocketNow();
                  window.setTimeout(() => onClose(), 550);
                }}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded-md bg-primary text-on-primary font-label text-label-lg transition-colors duration-150 ease-out hover:opacity-90 active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage-emerald"
              >
                <span
                  className="material-symbols-outlined text-[18px]"
                  aria-hidden="true"
                >
                  check_circle
                </span>
                <span>
                  {pocketConfirmed
                    ? 'Presence Resumed • Screen Dimming'
                    : 'Pocket Now'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setGlanceSecondsLeft(59);
                  onOneMinuteGlance();
                }}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-md bg-surface-container-high/80 text-on-surface border border-outline font-label text-label-lg transition-colors duration-150 ease-out hover:bg-surface-container-high active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-soft-indigo"
              >
                <svg
                  className="w-4 h-4 -rotate-90 shrink-0"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="9"
                    fill="none"
                    stroke="#CDC6B9"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx="12"
                    cy="12"
                    r="9"
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="2.5"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={glanceProgressOffset}
                    strokeLinecap="round"
                  />
                </svg>
                <span>
                  {glanceSecondsLeft !== null
                    ? `Glance Window Active (0:${String(glanceSecondsLeft).padStart(2, '0')})`
                    : '1-Minute Glance'}
                </span>
              </button>
            </div>
          </section>

          {/* Expandable Transparency Drawer ("Why did I get this?") */}
          <section
            aria-label="Local Trigger Transparency"
            className="rounded-xl bg-surface-container-low/95 backdrop-blur-md border border-outline-variant overflow-hidden"
          >
            <button
              type="button"
              aria-expanded={whyExpanded}
              aria-controls="why-drawer-body"
              onClick={() => setWhyExpanded((prev) => !prev)}
              className="w-full px-gutter-lg py-3.5 flex items-center justify-between gap-gutter-sm text-left hover:bg-surface-container/60 transition-colors duration-150 cursor-pointer"
            >
              <div className="flex items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-[18px] text-soft-indigo"
                  aria-hidden="true"
                >
                  psychology
                </span>
                <span className="font-title text-title-md text-on-surface">
                  Why did I get this?
                </span>
              </div>
              <span
                className="material-symbols-outlined text-[20px] text-on-surface-variant"
                aria-hidden="true"
              >
                {whyExpanded ? 'expand_less' : 'expand_more'}
              </span>
            </button>

            <div
              id="why-drawer-body"
              hidden={!whyExpanded}
              className="px-gutter-lg pb-gutter-lg pt-1 flex flex-col gap-gutter-sm border-t border-outline-variant/60"
            >
              <div className="rounded-md bg-surface-container p-3 flex flex-col gap-1 border border-outline-variant">
                <div className="flex items-center justify-between gap-gutter-xs">
                  <span className="font-label text-label-sm text-on-primary-container">
                    Tier 1 Gate • Co-Presence
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {prediction.tier1.checks.coPresence ? 'PASSED' : 'STANDBY'}
                  </span>
                </div>
                <p className="font-body text-body-md text-on-surface">
                  {explainability.tier1Trigger}
                </p>
              </div>

              <div className="rounded-md bg-surface-container p-3 flex flex-col gap-1 border border-outline-variant">
                <div className="flex items-center justify-between gap-gutter-xs">
                  <span className="font-label text-label-sm text-on-tertiary-container">
                    Tier 2 Signal • {prediction.triggerCategory}
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    Z-score {zScore >= 0 ? `+${zScore.toFixed(1)}` : zScore.toFixed(1)}
                  </span>
                </div>
                <p className="font-body text-body-md text-on-surface">
                  {microUnlockCount} micro-unlocks in 10 mins • Trigger:{' '}
                  {explainability.primaryDriver}
                </p>
              </div>

              <div className="rounded-md bg-secondary-container/70 p-3 flex items-center justify-between gap-gutter-sm border border-soft-indigo/30">
                <div className="flex flex-col">
                  <span className="font-label text-label-sm text-on-secondary-container">
                    Model Confidence
                  </span>
                  <span className="font-body text-label-sm text-on-surface-variant">
                    On-device GBDT + LinUCB Arm {prediction.recommendedArm}
                  </span>
                </div>
                <span className="font-mono text-mono-md text-on-secondary-container tabular-nums">
                  {explainability.modelConfidencePercent}% ({prediction.inferenceLatencyMs}ms)
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </dialog>
  );
}
