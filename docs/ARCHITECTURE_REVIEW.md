# Engineering Review, Critique & Blueprint Expansion

This document reviews the **Presence-Pulse Engineering Blueprint** and captures the exact architectural gaps we will fix as we build the codebase step by step.

---

## 1. Critical Blueprint Issues to Fix During Implementation

### 1.1 LinUCB Placeholder Stub (`selectLinUcbArm`)
- **Problem in Blueprint (Section 7.1):** `selectLinUcbArm` ignores `linUcbA` and `linUcbB` and computes `Math.random() * 0.5 + ...`.
- **Planned Fix:** Implement real matrix inversion (`invertMatrix` via Gauss-Jordan with partial pivoting), compute $\hat{\theta}_a = A_a^{-1} b_a$, evaluate the UCB term $x^\top \hat{\theta}_a + \alpha \sqrt{x^\top A_a^{-1} x}$, and update $A_a, b_a$ online upon post-nudge rewards.

### 1.2 BLE MAC Randomization vs. Tier 1 Co-Presence
- **Problem in Blueprint (Sections 2.1 & 3.1):** Modern iOS and Android rotate BLE Resolvable Private Addresses (RPAs) roughly every 15 minutes. Subtracting historical MACs can inflate `ble_ambient_novelty_ratio` above `0.4` during long meals.
- **Planned Fix:** Rely on ECDH-derived rotating service hashes for Pact peers (immune to MAC rotation), and smooth Pact RSSI using EMA ($\alpha_{\text{ble}} = 0.15$).

### 1.3 Inconsistent Thresholds Across Sections 2.1, 7.1, and 7.2
- **Problem in Blueprint:** Section 2.1 requires `RSSI > -82 dBm` and `>= 120s` dwell, whereas Section 7.2's React snippet omitted dwell time, used `> -80 dBm`, and switched to a `0–100` integer score (`>= 60`) instead of `0.68` probability.
- **Planned Fix:** Drive both the engine and the React UI from a single authoritative `PresencePulseEngine` kernel.

### 1.4 Reward Sign Double-Negation Typo
- **Problem in Blueprint (Section 2.4):** Formula subtracts `- w_3 * UserDismissDismissalPenalty`, while defining `UserDismissalPenalty` as `-1.2` (double-negative would add `+1.2`).
- **Planned Fix:** Define the penalty magnitude as positive `1.2` and subtract it cleanly:
  $$r(t) = w_1 \cdot \text{LockSpeedDelta} + w_2 \cdot \text{SocialEngagementReturn} - w_3 \cdot 1.2$$

### 1.5 Battery Degradation (`< 20%`) Parity
- **Problem in Blueprint (Section 4.4):** Rules for `< 20%` battery (disabling Tier 2 ML, dropping BLE duty cycle to `5%`, suppressing visual overlays) were absent from Section 7 code snippets.
- **Planned Fix:** Build `batterySupervisor.ts` as a first-class module in the inference pipeline.

### 1.6 TypeScript Syntax Errors in Section 7.1
- **Problem in Blueprint:** Stray `t` before the code block and invalid arrow syntax `Array.from({ length: size }, (, i) => ...)` missing `_`.
- **Planned Fix:** Enforce strict TypeScript (`strict: true`, `noUnusedLocals: true`).
