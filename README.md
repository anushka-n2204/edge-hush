# Edge Hush

**High-Precision Edge Intelligence for Phubbing Detection & Gentle Behavioral Realignment**

Edge Hush is a privacy-first, on-device behavioral intervention prototype that detects habitual smartphone checking during co-located social engagement ("phubbing") and delivers calm, non-shaming nudges—arbitrated locally by a Disjoint LinUCB contextual multi-armed bandit.

---

## Core Design Principles

- **100% On-Device, 0% Cloud:** All context gating, feature extraction, inference, and bandit learning happen locally with ephemeral 30-second RAM ring buffers.
- **Zero-Content Inspection:** Never inspects keystrokes, message bodies, camera feeds, or audio transcripts—tracking only timing deltas, coarse motion/BLE proximity, and foreground app categories.
- **Ultra-Low Battery Budget (`< 1.5% / day`):** Tier 1 deterministic gating bypasses ML completely during solo movement or sleep states, and gracefully degrades below 20% battery.
- **Psychological Safety:** Replaces streak-shaming with a loss-aversion-free **Additive Presence Ring**, a 5-minute **Step-Out Pass**, a 1-tap **Work / On-Call Override**, and an explainable **"Why did I get this?"** inspection drawer.

---

## Architecture Overview

```text
[ Hardware Sensors & OS Broadcasts ]
  │ BLE Radio (Duty-Cycled: 0% / 5% / 25% / 50%)
  │ Inertial Measurement Unit (30s RAM Ring Buffer)
  │ Notification Latency & App Category Deltas
  │ Battery & Power Rail Supervisor
         │
         ▼
[ Tier 1: Deterministic Context Gate ] ── (Solo / Sleep / Override) ──► Bypass ML (0 ms)
         │
         │ Social Candidate (Screen ON + Co-Presence + Dwell >= 120s)
         ▼
[ Tier 2: 16-Dim Feature Extractor ]
         ├────────────────────────────────────────┐
         ▼                                        ▼
[ Model A: Phubbing Scorer (GBDT) ]    [ Model B: Trigger MLP ]
         │ (P_phub >= 0.68)                       │ (Notification / Boredom / Habit / Panic)
         └───────────────────┬────────────────────┘
                             ▼
         [ Disjoint LinUCB Contextual Bandit ]
                             │
       ┌─────────────────────┼─────────────────────┐
       ▼                     ▼                     ▼
[ Haptic Breath ]   [ Mindful Friction ]   [ Presence Ring Glow ]
```

---

## Mobile-First Frontend Screens

1. **Presence Ring Dashboard (`src/components/PresenceRingDashboard.tsx`)**
   - `100% On-Device • 0% Cloud` status pill and 1-tap **Work / On-Call Override**
   - **Additive Presence Ring** (`mins` present tonight with zero broken-streak penalties)
   - **Mutual Ambient Mode** card with live Pact BLE RSSI (`ECDH Local`) and **Step-Out Pass (5 min)** countdown
2. **Mindful Friction & Why Drawer (`src/components/MindfulFrictionOverlay.tsx`)**
   - Non-blocking native `<dialog>` overlay (`"Stepping into the moment?"`) with `"Pocket Now"` and `"1-Minute Glance"` (60s shrinking perimeter ring)
   - Expandable **"Why did I get this?"** drawer revealing Tier 1 Gate status, Tier 2 Z-score & trigger attribution, and model confidence
3. **Shared Phone-Free Pacts (`src/components/SharedPactsView.tsx`)**
   - Local ECDH QR pairing graphic, shared phone-free hours summary, and bilateral Pact rule switches (`Dinner Table Pact`, `Weekend Coffee Window`)
4. **Morning Reflection & Telemetry (`src/components/MorningReflectionView.tsx`)**
   - `08:30 AM Digest` showing presence percentage, Mindful Catches, **External vs. Internal Trigger Breakdown**, granular sensor permission toggles, and local SQLCipher status
5. **Edge Telemetry Injection Lab (`src/components/TelemetryLabDrawer.tsx`)**
   - Accessible via the `Lab` pill on the dashboard for testing scenario presets (`Dinner Pact`, `Solo Commute`, `Battery <20% Fallback`, `Day 2 Cold Start`), live sensor sliders, LinUCB arm scores, and SQLCipher keyring epoch rotation

---

## Repository Structure

```text
Edge_Hush/
├── docs/
│   ├── BLUEPRINT.md                  # Full technical specification & runtime mapping
│   └── ARCHITECTURE_REVIEW.md        # Engineering critique, fixes applied & roadmap
├── src/
│   ├── engine/
│   │   ├── types.ts                  # Telemetry, 16-dim vector, power & bandit types
│   │   ├── featureExtractor.ts       # 30-slot RingBuffer, RSSI EMA, Z-score & 16-dim extractor
│   │   ├── linUcb.ts                 # Disjoint LinUCB solver, matrix inverse & reward updates
│   │   ├── batterySupervisor.ts      # Adaptive BLE duty-cycle & <20% battery degradation
│   │   ├── offlineAdapter.ts         # IOfflineSignalAdapter, SqlCipherOfflineSync & SHA-256 BSSID hash
│   │   └── EdgeHushEngine.ts         # Unified Tier 1 -> Tier 2 -> LinUCB inference kernel
│   ├── components/
│   │   ├── BottomNav.tsx             # Presence / Pacts / Reflect mobile navigation
│   │   ├── PresenceRingDashboard.tsx # Screen 1: Presence Ring & Mutual Ambient Mode
│   │   ├── MindfulFrictionOverlay.tsx# Screen 2: Mindful Friction modal & Why drawer
│   │   ├── SharedPactsView.tsx       # Screen 3: ECDH QR pairing & Pact toggles
│   │   ├── MorningReflectionView.tsx # Screen 4: Morning digest & granular sensor switches
│   │   └── TelemetryLabDrawer.tsx    # Interactive scenario & LinUCB testing drawer
│   ├── App.tsx                       # Root app wiring engine, offline ledger & screens
│   ├── index.css                     # Tailwind CSS v4 @theme design tokens & animations
│   └── main.tsx                      # React 19 entry point
├── tests/
│   └── engine.test.ts                # Vitest suite (8 unit tests)
├── index.html
├── package.json
└── vite.config.ts
```

---

## Getting Started

### Prerequisites

- Node.js 20+ (tested on Node v26.4.0)
- npm 10+

### Run Locally

```bash
git clone https://github.com/anushka-n2204/edge-hush.git
cd edge-hush
npm install
npm run dev
```

### Test & Production Build

```bash
npm test       # Runs Vitest suite (tests/engine.test.ts)
npm run build  # Runs strict TypeScript check (tsc -b) + Vite production bundle
```

---

## Documentation

- **[Engineering Blueprint](docs/BLUEPRINT.md)** — Full privacy tenets, Tier 1/2 pipeline, LinUCB equations, feature engineering, battery strategy, and implementation mapping.
- **[Architecture Review & Roadmap](docs/ARCHITECTURE_REVIEW.md)** — Spec critique, resolved design bugs, and native mobile Phase 2–4 roadmap.
