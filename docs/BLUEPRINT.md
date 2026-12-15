# Edge Hush: Engineering Blueprint

**High-Precision Edge Intelligence for Phubbing Detection & Gentle Behavioral Realignment**

---

## 1. Executive Overview & Privacy-First Architecture

Edge Hush addresses **phubbing** (phone-snubbing)—the habitual impulse to check a personal smartphone during co-located social engagement. Because social interaction occurs in intimate, high-trust environments, adoption hinges on absolute privacy, uncompromised battery longevity, and psychological safety.

Edge Hush rejects cloud-reliant telemetry. The system executes all context detection, behavioral scoring, and nudge arbitration strictly on-device.

### 1.1 Core Architectural Tenets

- **Zero-Knowledge Edge Intelligence:** Raw sensor telemetry (accelerometer, gyroscope, BLE packets, and audio energy metrics) never traverses a network interface. Telemetry remains ephemeral in a 30-second ring buffer in volatile memory (RAM).
- **Local SQLCipher Storage:** Persistent user baselines, session summaries, and bandit weights are stored within an encrypted SQLite database using SQLCipher (AES-256-CBC). Decryption keys reside within the hardware-backed keystore (Android Keystore / iOS Secure Enclave).
- **Zero-Content Inspection:** The engine never processes keystrokes, notification payloads, camera feeds, or recorded audio transcripts. Notification tracking monitors strictly metadata deltas (arrival timestamps and anonymous system category tags such as `CATEGORY_MESSAGE` or `CATEGORY_PROMO`).
- **Modular Signal Adapters:** Sensor ingress is decoupled via pluggable interfaces (`IOfflineSignalAdapter`), enabling system support for "Offline Days" and device-level hardware disparities without altering inference kernels.

### 1.2 High-Level System Architecture

```text
[ Hardware Sensors & OS Broadcasts ]
  │ BLE Radio (Duty-Cycled)
  │ Inertial Measurement Unit (IMU FIFO)
  │ Notification Metadata Broker
  │ Battery & Power Rail Supervisor
         │
         ▼
[ Tier 1: Deterministic Context Gate ] ──── (Negative: Solo/Pocketed) ───┐
         │                                                              │
         │ Positive (Social Candidate)                                 │ Short-Circuit
         ▼                                                              │ Sleep State
[ Tier 2: Real-Time Feature Extractor ]                                 │
         │ Ring Buffer Featurization                                    │
         ├────────────────────────────────────────┐                     │
         ▼                                        ▼                     ▼
[ Model A: Phubbing Scorer (GBDT) ]    [ Model B: Trigger MLP ]    [ Idle Power Rail ]
         │ (P_phub >= 0.68)                       │ (Trigger Attribution)
         └───────────────────┬────────────────────┘
                             ▼
         [ LinUCB Contextual Bandit Nudge Policy ]
                             │
            ┌────────────────┴────────────────┐
            ▼                                 ▼
   [ Haptic Breath Actuator ]      [ Mindful Friction Overlay ]
```

---

## 2. Two-Tier Hierarchical On-Device ML Pipeline

To satisfy the dual constraints of instantaneous responsiveness (`< 5 ms` end-to-end inference) and ultra-low quiescent power draw, Edge Hush employs a two-tier execution cascade.

### 2.1 Tier 1: Deterministic Context Gate

Tier 1 acts as a zero-cost heuristic gatekeeper. Complex feature extraction and model inference are suspended unless all four conditions are simultaneously verified:

1. **Screen State:** Display power state is ON (`ACTION_SCREEN_ON` / `UIScreen.didConnectNotification`).
2. **Hardware Co-Presence Clue:** Active connection to a known "Pact" peer via BLE RSSI (`> -82 dBm`), or ambient BLE scan detecting `>= 2` sustained human-worn devices within estimated social distance (`RSSI > -82 dBm`, moderate novelty ratio `0.1–0.4`).
3. **Temporal Coherence:** Device has been stationary or semi-stationary for `>= 120 seconds` (`stationaryDwellMins >= 2.0`), preventing activation while walking solo or commuting.
4. **No Active Suppression:** No Step-Out Pass, Work / On-Call Override, or Protected Calendar/Sleep Window is active.

If any Tier 1 check evaluates to `false`, the system remains in Deep Sleep or Ambient Baseline mode and ML models are completely bypassed.

### 2.2 Tier 2: Feature Extraction Pipeline

Upon a Tier 1 positive evaluation, the feature extractor pulls raw deltas from the rolling 30-second RAM buffer and sliding history windows, producing a 16-dimensional compact feature vector covering:

- Co-presence RSSI Exponential Moving Average (`ble_pact_rssi_ema`)
- Ambient Bluetooth device churn rate (`ble_ambient_novelty_ratio`)
- Continuous stationarity dwell time (`stationary_dwell_mins`)
- Instantaneous screen micro-unlock count past 10 min (`micro_unlock_count_10m`)
- Unlock interval variation coefficient (`inter_unlock_cv`)
- App-switching transition entropy (`app_switch_entropy_5m`)
- Angular velocity matching table-to-face glance (`table_glance_tilt_rate`)
- Elapsed latency between prior notification and unlock (`notif_to_unlock_latency_ms`)
- Silent burst flag (`silent_burst_flag`)
- App classification flags (`SOCIAL_FEED`, `COMMUNICATION`, `UTILITY`)
- Historical personalized Z-score deviation (`personalized_z_score`)
- Ambient device density, screen-on duration, and motion variance features

### 2.3 Tier 2 Model Specifications

| Parameter | Model A: Phubbing Scorer | Model B: Trigger Classifier |
|---|---|---|
| **Model Type** | Gradient Boosted Decision Tree (LightGBM / XGBoost) | Compact Multi-Layer Perceptron (PyTorch C++ Core) |
| **Target Artifact Footprint** | ~180 KB (Compiled C-array / flatbuffer) | ~95 KB (Quantized INT8 weights) |
| **Target Inference Latency** | `< 1.2 ms` (Single thread ARM NEON) | `< 1.8 ms` (Single thread ARM NEON) |
| **Input Vector** | 16-dimensional continuous/discrete numeric | 8-dimensional normalized input vector |
| **Primary Target** | Binary: Phubbing occurrence probability (`P_phub`) | Multi-class: `NOTIFICATION`, `BOREDOM`, `HABIT`, `EXTERNAL_PANIC` |
| **Loss Function** | Binary Logloss with custom focal loss weights | Categorical Cross-Entropy |

### 2.4 Contextual Multi-Armed Bandit (LinUCB) for Nudge Selection

Edge Hush applies **Disjoint LinUCB** over 4 intervention arms:

- **Arm 0:** Silent Pass-Through (Do not intervene)
- **Arm 1:** Subtle Haptic "Breath" Pulse (Dual soft vibration)
- **Arm 2:** Mindful Friction Overlay (Modal intercept: `"1-Minute Glance"` vs `"Pocket Now"`)
- **Arm 3:** Companion Presence Ring Pulse (Ambient UI edge glow)

For each arm $a \in \{0, 1, 2, 3\}$ with context vector $x_t \in \mathbb{R}^d$:

$$a_t = \arg\max_a \left( x_t^\top \hat{\theta}_a + \alpha \sqrt{x_t^\top A_a^{-1} x_t} \right)$$

Where:
- $A_a = I_d + \sum x_k x_k^\top$
- $b_a = \sum r_k x_k$
- $\hat{\theta}_a = A_a^{-1} b_a$
- $\alpha = 0.25$ (calibrated exploration parameter after cold start)

#### Reward Formulation (evaluated 90s post-nudge)

$$r(t) = w_1 \cdot \text{LockSpeedDelta} + w_2 \cdot \text{SocialEngagementReturn} - w_3 \cdot \text{UserDismissalPenalty}$$

- `LockSpeedDelta`: `+1.0` if screen is locked within 8 seconds; `0.0` otherwise.
- `SocialEngagementReturn`: `+0.5` if physical motion indicates face-to-face conversational gesture post-lock.
- `UserDismissalPenalty`: `1.2` subtracted if the user explicitly dismisses the friction modal and remains on an infinite scroll app `> 30` seconds.

### 2.5 Cold-Start Strategy vs. On-Device Adaptation

- **Days 1–3 (Cold Start):** Fixed safe heuristics with $\alpha = 0.0$ (pure exploitation). Interventions throttled to a maximum of 2 per social session.
- **Days 4+ (Continuous Adaptation):** Streaming updates to $A_a$ and $b_a$ with daily parameter consolidation at 03:00 AM local time while charging.

---

## 3. Feature Engineering Specifications

- **Co-Presence & Environment:**
  - `ble_pact_rssi_ema`: $\text{EMA}_t = 0.15 \cdot \text{RSSI}_t + 0.85 \cdot \text{EMA}_{t-1}$
  - `ble_ambient_novelty_ratio`: $\frac{\text{Count}(\text{MAC}_{\text{unique}, 15m} - \text{MAC}_{\text{historical stable}})}{\text{Count}(\text{MAC}_{\text{total}, 15m})}$
  - `stationary_dwell_mins`: Continuous duration with $\text{Var}(a_t) < 0.04\ \text{m/s}^2$
  - `LocationKey`: `SHA256(BSSID_raw + DeviceSalt)`
  - Protected Windows: Calendar meetings, driving mode, or late-night sleep windows (`23:00–07:00`).
- **Fragmentation & Compulsion:**
  - `micro_unlock_count_10m`: Unlocks with screen-on duration $\le 12\text{ s}$ in past 10 min.
  - `inter_unlock_cv`: $\sigma_{\text{unlock}} / \mu_{\text{unlock}}$ over 60 min.
  - `app_switch_entropy_5m`: $H = -\sum p_i \log_2(p_i)$ over 5 min.
  - `table_glance_tilt_rate`: $\sqrt{(d\text{pitch}/dt)^2 + (d\text{roll}/dt)^2}$
- **Trigger Attribution & Baseline Deviation:**
  - `notif_to_unlock_latency_ms`: $t_{\text{unlock}} - t_{\text{last\_notification}}$ (`< 1800 ms` reactive; `> 10000 ms` proactive).
  - `silent_burst_flag`: Zero notifications within 30 min + elevated foreground switching.
  - `personalized_z_score`: $Z_t = \frac{x_t - \mu_{d,h}}{\max(\sigma_{d,h}, 0.5)}$.

---

## 4. Battery-Saving Sensor Sampling Strategy

Target total daily battery consumption: `< 1.5%` on 3,000–4,500 mAh hardware.

| State Machine Mode | Scan Window (ms) | Scan Interval (ms) | Duty Cycle | Transition Trigger |
|---|---:|---:|---:|---|
| **Deep Sleep** | 0 | 0 | 0.0% | Stationary, screen off, zero motion `> 15m` |
| **Ambient Baseline** | 150 | 3000 | 5.0% | Significant motion detected |
| **Social Candidate** | 300 | 1200 | 25.0% | Tier 1 criteria met; validating RSSI |
| **Active Pact Session** | 500 | 1000 | 50.0% | Both Pact devices verified in `< 2m` range |

### Budget-Aware Graceful Degradation (`< 20%` Battery)

1. Tier 2 ML inference disabled; falls back to deterministic single-variable heuristic (`microUnlocks > 3 in 5m && screenOn > 45s`).
2. Active Pact BLE duty cycle throttles to `5.0%` (`150ms / 3000ms`).
3. Visual Mindful Friction Overlays are suppressed; interventions drop strictly to haptic breath pulses (or silent pass-through).

---

## 5. Behavioral Psychology & Gentle Nudge Engine

- **Haptic "Breath" Pulse:** 0–400 ms ramp-up (50 Hz $\to$ 120 Hz), 400–1200 ms exponential decay to 0 Hz.
- **Mindful Friction Overlay:** Non-blocking modal offering `"1-Minute Glance"` (60s perimeter countdown ring) vs `"Pocket Now"` (`+1.5` combined lock + social gesture reward).
- **Implementation Intentions:** If-Then pre-commitments bound to Pact sessions.
- **Loss-Aversion-Free Presence Rings:** Strictly additive accumulation; phone pickups pause rather than break progress.

---

## 6. Relationship-Based Features & User Control

- **Pact Setup:** Ephemeral QR + ECDH 128-bit shared secret + rotating non-trackable BLE hashes.
- **Mutual Ambient Mode:** Automatic specialized DND when `RSSI > -75 dBm` for `> 3 minutes`.
- **Step-Out Pass:** 5-minute mutual pause to avoid guilt or false positives during urgent calls.
- **Next-Morning Reflection Summaries (08:30 AM):** Co-present social minutes, mindful catches, and External vs. Internal trigger breakdown without shaming language.
- **Explainable Inspection Drawer:** Exposes Tier 1 trigger, Tier 2 behavioral drivers, primary trigger attribution, and model confidence.
- **Granular Sensor Toggles & Work/On-Call Override:** Per-sensor opt-outs and 1-tap override.

---

## 7. Reference Implementation Mapping

| Blueprint Component | Implemented Module |
|---|---|
| Telemetry Contracts & Types | [`src/engine/types.ts`](../src/engine/types.ts) |
| 30s RAM Ring Buffer & 16-Dim Feature Extractor | [`src/engine/featureExtractor.ts`](../src/engine/featureExtractor.ts) |
| Disjoint LinUCB Solver & Reward Formulation | [`src/engine/linUcb.ts`](../src/engine/linUcb.ts) |
| Adaptive BLE Duty-Cycle & `< 20%` Battery Supervisor | [`src/engine/batterySupervisor.ts`](../src/engine/batterySupervisor.ts) |
| Salted BSSID Hashing & SQLCipher Offline Ledger | [`src/engine/offlineAdapter.ts`](../src/engine/offlineAdapter.ts) |
| Tier 1/2 Cascade, Cold-Start Guard & Explainability | [`src/engine/EdgeHushEngine.ts`](../src/engine/EdgeHushEngine.ts) |
| 4-Screen Mobile Frontend & Telemetry Injection Lab | [`src/components/`](../src/components) & [`src/App.tsx`](../src/App.tsx) |
| Automated Unit Verification (Vitest) | [`tests/engine.test.ts`](../tests/engine.test.ts) |
