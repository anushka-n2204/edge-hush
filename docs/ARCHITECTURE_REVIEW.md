# Architecture Review, Resolved Spec Issues & Roadmap

This document reviews the **Edge Hush Engineering Blueprint** ([docs/BLUEPRINT.md](BLUEPRINT.md)), documents the specification bugs resolved in the reference implementation, and outlines the roadmap from this web/TypeScript prototype to native mobile deployment.

---

## 1. Specification Gaps & Implemented Resolutions

### 1.1 LinUCB Placeholder Selection (`selectLinUcbArm`)
- **Blueprint Gap (Section 7.1):** The draft prototype stubbed `selectLinUcbArm` with `Math.random() * 0.5 + ...`, ignoring `linUcbA` and `linUcbB`.
- **Implemented Fix (`src/engine/linUcb.ts`):** Implemented `DisjointLinUCB` with Gauss-Jordan partial-pivoting matrix inversion (`invertMatrix`), exact $\hat{\theta}_a = A_a^{-1} b_a$ estimation, UCB scoring ($x^\top \hat{\theta}_a + \alpha \sqrt{x^\top A_a^{-1} x}$), cold-start `alphaOverride` support ($\alpha = 0.0$), and online matrix updates ($A_a \leftarrow A_a + x x^\top$, $b_a \leftarrow b_a + r x$).

### 1.2 BLE MAC Randomization vs. Tier 1 Co-Presence
- **Blueprint Gap (Sections 2.1 & 3.1):** iOS and Android rotate BLE Resolvable Private Addresses (RPAs) roughly every 15 minutes, which can inflate `ble_ambient_novelty_ratio` above `0.4` during longer social gatherings.
- **Implemented Fix (`src/engine/featureExtractor.ts`, `src/engine/EdgeHushEngine.ts`):** Pact peers rely on ECDH-derived proximity tokens rather than static MACs, smoothed via `updateBleRssiEma` ($\alpha_{\text{ble}} = 0.15$). Ambient BLE cluster evaluation remains an explicit secondary path gated by `stationaryDwellMins >= 2.0`.

### 1.3 Unified Thresholds Across Engine and UI
- **Blueprint Gap (Sections 2.1, 7.1 & 7.2):** Thresholds drifted between the text spec (`RSSI > -82 dBm`, `dwell >= 120s`, `P_phub >= 0.68`) and the React snippet (`> -80 dBm`, no dwell check, `0–100` score `>= 60`).
- **Implemented Fix (`src/engine/EdgeHushEngine.ts`, `src/App.tsx`):** All 4 frontend views and the Telemetry Lab consume predictions directly from a single authoritative `EdgeHushEngine` instance (`PHUBBING_THRESHOLD = 0.68`, `blePactRssi > -82`, `stationaryDwellMins >= 2.0`).

### 1.4 Reward Sign Double-Negation Typo
- **Blueprint Gap (Section 2.4):** The draft formula subtracted `- w_3 * UserDismissDismissalPenalty` while assigning `-1.2` to the penalty variable (a double-negative that would reward dismissal).
- **Implemented Fix (`src/engine/linUcb.ts`):** `DisjointLinUCB.computeReward` defines `dismissalPenalty` as positive `1.2` and subtracts it cleanly:
  $$r(t) = w_1 \cdot \text{LockSpeedDelta} + w_2 \cdot \text{SocialEngagementReturn} - w_3 \cdot \text{UserDismissalPenalty}$$

### 1.5 Battery Degradation (`< 20%`) Parity
- **Blueprint Gap (Section 4.4):** Rules for `< 20%` battery (disabling Tier 2 ML, throttling BLE duty cycle to `5%`, suppressing visual overlays) were absent from Section 7 reference code.
- **Implemented Fix (`src/engine/batterySupervisor.ts`, `src/engine/EdgeHushEngine.ts`):** `evaluatePowerState()` transitions to `BATTERY_SAVER_DEGRADED` below `20%` charge, throttling BLE to `150ms / 3000ms` (`5%`), switching inference to the single-variable fallback (`microUnlocksPast5m > 3 && screenOnDurationSec > 45`), and downgrading visual overlays to Arm 1 (`Haptic "Breath" Pulse`).

### 1.6 TypeScript Strictness & Syntax Cleanups
- **Blueprint Gap (Section 7.1):** Stray tokens and invalid `Array.from({ length: size }, (, i) => ...)` syntax.
- **Implemented Fix (`tsconfig.app.json`):** Enforced `strict: true`, `noUnusedLocals: true`, and `noUnusedParameters: true` across `src/` and `tests/`.

---

## 2. Architecture & Production Roadmap

| Phase | Scope | Status |
|---|---|---|
| **Phase 1 — Reference Engine & Web Prototype** | Tier 1 gate, 30-slot RAM ring buffer, 16-dim feature extractor, GBDT + Trigger MLP pipeline, Disjoint LinUCB solver, battery/BLE supervisor, salted BSSID hashing, 4-screen mobile UI, Telemetry Lab, and Vitest suite. | **Complete (This Repo)** |
| **Phase 2 — Native Mobile Inference Core** | Port `EdgeHushEngine` and ring buffers to C++20 (`libedge_hush.so` / XCFramework) with JNI & Swift bridges, compiled LightGBM (`~180 KB`), and quantized INT8 MLP (`~95 KB`). | Planned |
| **Phase 3 — Encrypted Storage & BLE Hardware** | Bind `SqlCipherOfflineSync` to native SQLCipher (`Android Keystore` / `iOS Secure Enclave`) and implement P-256 ECDH QR handshake over native BLE GATT/advertising. | Planned |
| **Phase 4 — Shadow-Mode Calibration** | Validate Cold-Start thresholds (`Days 1–3`) with optional on-device Experience Sampling Method (ESM) labels prior to enabling live bandit exploration (`alpha = 0.25`). | Planned |
