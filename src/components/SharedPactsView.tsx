import { useState } from 'react';

interface PactRule {
  id: string;
  title: string;
  schedule: string;
  enabled: boolean;
}

const INITIAL_PACTS: PactRule[] = [
  {
    id: 'dinner',
    title: 'Dinner Table Pact',
    schedule: '7:00 PM – 9:30 PM • With Alex',
    enabled: true,
  },
  {
    id: 'coffee',
    title: 'Weekend Coffee Window',
    schedule: 'Sat–Sun 9:00 AM – 11:00 AM',
    enabled: true,
  },
];

export function SharedPactsView() {
  const [pacts, setPacts] = useState<PactRule[]>(INITIAL_PACTS);

  const togglePact = (id: string) => {
    setPacts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p))
    );
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <header className="px-page-margin pt-gutter-lg pb-gutter-sm flex flex-col gap-gutter-xs">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h1 className="font-headline text-headline-lg text-on-surface">
            Shared Phone-Free Pacts
          </h1>
          <span
            className="material-symbols-outlined text-[22px] text-soft-indigo shrink-0"
            aria-hidden="true"
          >
            handshake
          </span>
        </div>
        <p className="font-body text-body-md text-on-surface-variant text-pretty">
          Symmetric, opt-in agreements — zero partner surveillance.
        </p>
      </header>

      <div className="px-page-margin flex flex-col gap-gutter-md">
        {/* QR / Ephemeral BLE Pairing Card */}
        <article className="w-full rounded-xl bg-surface-container/85 backdrop-blur-md border border-outline-variant p-gutter-lg flex flex-col items-center text-center gap-gutter-md">
          <div className="w-full flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-sm text-on-secondary-container bg-secondary-container px-2.5 py-1 rounded-full border border-soft-indigo/30">
              Local ECDH Key Exchange
            </span>
            <span className="font-mono text-mono-sm text-on-primary-container tabular-nums">
              BLE 5.3 Ready
            </span>
          </div>

          <div className="relative p-gutter-md rounded-xl bg-surface-bright border border-soft-indigo/40 flex items-center justify-center">
            <svg
              className="w-36 h-36 text-on-surface-bright"
              viewBox="0 0 120 120"
              fill="currentColor"
              aria-label="Ephemeral BLE Pairing QR Code"
            >
              <rect
                x="8"
                y="8"
                width="32"
                height="32"
                rx="4"
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
              />
              <rect x="18" y="18" width="12" height="12" rx="2" />
              <rect
                x="80"
                y="8"
                width="32"
                height="32"
                rx="4"
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
              />
              <rect x="90" y="18" width="12" height="12" rx="2" />
              <rect
                x="8"
                y="80"
                width="32"
                height="32"
                rx="4"
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
              />
              <rect x="18" y="90" width="12" height="12" rx="2" />
              <circle cx="60" cy="60" r="10" fill="#494BD6" />
              <circle cx="60" cy="60" r="4" fill="#FFFFFF" />
              <rect x="48" y="12" width="8" height="8" rx="1.5" />
              <rect x="64" y="12" width="8" height="8" rx="1.5" />
              <rect x="48" y="28" width="8" height="8" rx="1.5" />
              <rect x="12" y="48" width="8" height="8" rx="1.5" />
              <rect x="28" y="48" width="8" height="8" rx="1.5" />
              <rect x="12" y="64" width="8" height="8" rx="1.5" />
              <rect x="84" y="48" width="8" height="8" rx="1.5" />
              <rect x="100" y="48" width="8" height="8" rx="1.5" />
              <rect x="84" y="64" width="8" height="8" rx="1.5" />
              <rect x="48" y="84" width="8" height="8" rx="1.5" />
              <rect x="64" y="84" width="8" height="8" rx="1.5" />
              <rect x="48" y="100" width="8" height="8" rx="1.5" />
              <rect x="80" y="80" width="12" height="12" rx="2" fill="#10B981" />
              <rect x="98" y="98" width="10" height="10" rx="2" />
            </svg>
          </div>

          <p className="font-body text-body-md text-on-surface text-pretty max-w-xs">
            Scan with a friend at the table to start a Pact
          </p>
        </article>

        {/* Shared Aggregated Stats Banner */}
        <section
          aria-label="Shared Weekly Presence"
          className="rounded-lg bg-primary-container/60 border border-sage-emerald/30 px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm"
        >
          <div className="flex items-center gap-gutter-sm">
            <span
              className="material-symbols-outlined text-[22px] text-on-primary-container shrink-0"
              aria-hidden="true"
            >
              diversity_3
            </span>
            <div className="flex flex-col">
              <span className="font-title text-title-md text-on-surface tabular-nums">
                11.5 Phone-Free Hours Together
              </span>
              <span className="font-body text-label-sm text-on-primary-container">
                This week across active bilateral pacts
              </span>
            </div>
          </div>
        </section>

        {/* Active Pact Rules */}
        <section
          aria-label="Active Pact Rules"
          className="flex flex-col gap-gutter-sm"
        >
          <h2 className="font-title text-title-md text-on-surface">
            Active Pact Rules
          </h2>

          {pacts.map((pact) => (
            <div
              key={pact.id}
              className="flex items-center justify-between gap-gutter-md w-full p-gutter-md rounded-lg bg-surface-container border border-outline-variant"
            >
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-title text-title-md text-on-surface">
                  {pact.title}
                </span>
                <span
                  id={`pact-desc-${pact.id}`}
                  className="font-mono text-mono-sm text-on-surface-variant tabular-nums"
                >
                  {pact.schedule}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={pact.enabled}
                aria-label={pact.title}
                aria-describedby={`pact-desc-${pact.id}`}
                onClick={() => togglePact(pact.id)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150 ease-out ${
                  pact.enabled
                    ? 'bg-primary border-primary'
                    : 'bg-surface-container-high border-outline'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 rounded-full transition-transform duration-150 ease-out ${
                    pact.enabled
                      ? 'translate-x-6 bg-on-primary'
                      : 'translate-x-1 bg-on-surface-variant'
                  }`}
                />
              </button>
            </div>
          ))}
        </section>

        {/* Explicit Privacy Guarantee Note */}
        <footer className="rounded-lg bg-surface-container-low border border-outline-variant px-gutter-md py-3 flex items-center gap-gutter-sm">
          <span
            className="material-symbols-outlined text-[18px] text-on-primary-container shrink-0"
            aria-hidden="true"
          >
            lock
          </span>
          <p className="font-body text-label-sm text-on-surface-variant text-pretty">
            Individual app usage &amp; unlock counts stay strictly private.
          </p>
        </footer>
      </div>
    </div>
  );
}
