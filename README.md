# Presence-Pulse (`Edge_Hush`) — Step-by-Step Build

This branch (`step-by-step`) builds Presence-Pulse incrementally, one focused stage at a time:

- **Stage 1 (Current):** Structured specification ([docs/BLUEPRINT.md](docs/BLUEPRINT.md)) & engineering critique ([docs/ARCHITECTURE_REVIEW.md](docs/ARCHITECTURE_REVIEW.md))
- **Stage 2:** Project scaffold (`Vite + React + TypeScript + Tailwind CSS v4 + Vitest`)
- **Stage 3:** Core types, 30-second RAM ring buffer & 16-dimensional feature extractor
- **Stage 4:** Disjoint LinUCB contextual bandit solver & reward engine
- **Stage 5:** Battery & BLE duty-cycle supervisor + SQLCipher offline adapter
- **Stage 6:** Unified `PresencePulseEngine` (Tier 1 Gate + GBDT + Trigger MLP + Cold-Start guard)
- **Stage 7:** Behavioral UI components (`PresenceRing`, `HapticBreathVisualizer`, `MindfulFrictionModal`, `ExplainabilityDrawer`)
- **Stage 8:** Interactive engineering workbench (`PresencePulseSimulator`) & full unit test suite
