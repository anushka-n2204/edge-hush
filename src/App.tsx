import { useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav, type EdgeHushTab } from './components/BottomNav';
import { MindfulFrictionOverlay } from './components/MindfulFrictionOverlay';
import { MorningReflectionView } from './components/MorningReflectionView';
import { PresenceRingDashboard } from './components/PresenceRingDashboard';
import { SharedPactsView } from './components/SharedPactsView';
import { TelemetryLabDrawer } from './components/TelemetryLabDrawer';
import { EdgeHushEngine } from './engine/EdgeHushEngine';
import { SqlCipherOfflineSync } from './engine/offlineAdapter';
import type { RawTelemetrySnapshot, SensorPermissions } from './engine/types';

const INITIAL_TELEMETRY: RawTelemetrySnapshot = {
  timestampMs: Date.now(),
  screenOn: true,
  blePactRssi: -68,
  bleNoveltyRatio: 0.22,
  stationaryDwellMins: 14,
  microUnlocksPast10m: 4,
  microUnlocksPast5m: 3,
  screenOnDurationSec: 55,
  interUnlockCv: 0.26,
  appSwitchEntropy: 2.05,
  tableGlanceTiltRate: 1.6,
  lastNotifLatencyMs: 1_680_000, // 28 minutes ago (Internal Habit)
  foregroundAppCategory: 'SOCIAL_FEED',
  batteryPercent: 84,
  ambientHumanDeviceCount: 2,
  pactPeerName: "Alex's Pixel",
  bssid: 'AA:BB:CC:11:22:33',
  protectedWindowActive: false,
  stepOutPassActive: false,
  workOverrideActive: false,
  dayIndex: 6,
};

export function App() {
  const engineRef = useRef<EdgeHushEngine>(new EdgeHushEngine());
  const offlineSyncRef = useRef<SqlCipherOfflineSync>(new SqlCipherOfflineSync());

  const [activeTab, setActiveTab] = useState<EdgeHushTab>('presence');
  const [telemetry, setTelemetry] =
    useState<RawTelemetrySnapshot>(INITIAL_TELEMETRY);
  const [permissions, setPermissions] = useState<SensorPermissions>(() =>
    engineRef.current.getPermissions()
  );
  const [presentMinutes, setPresentMinutes] = useState(48);
  const [ringPercent, setRingPercent] = useState(72);
  const [frictionOpen, setFrictionOpen] = useState(false);
  const [labOpen, setLabOpen] = useState(false);
  const [banditTick, setBanditTick] = useState(0);
  const [ledgerTick, setLedgerTick] = useState(0);

  const prediction = useMemo(() => {
    engineRef.current.setPermissions(permissions);
    return engineRef.current.evaluate({
      ...telemetry,
      timestampMs: Date.now(),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [telemetry, permissions, banditTick]);

  useEffect(() => {
    offlineSyncRef.current
      .persistLocalDelta(telemetry, {
        locationKeyHash: 'local-enclave-sha256',
        isPhubbing: prediction.isPhubbing,
        recommendedArm: prediction.recommendedArm,
        triggerCategory: prediction.triggerCategory,
      })
      .then(() => setLedgerTick((t) => t + 1));
  }, [
    telemetry,
    prediction.isPhubbing,
    prediction.recommendedArm,
    prediction.triggerCategory,
  ]);

  const morningSummary = useMemo(
    () => offlineSyncRef.current.getMorningReflectionSummary(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ledgerTick]
  );

  const handleTogglePermission = (key: keyof SensorPermissions) => {
    setPermissions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handlePocketNow = () => {
    engineRef.current.recordInterventionFeedback(
      telemetry,
      prediction.recommendedArm,
      {
        lockedWithin8s: true,
        conversationalGestureReturn: true,
        dismissedAndScrolledOver30s: false,
      }
    );
    offlineSyncRef.current.recordMindfulCatch(3);
    setPresentMinutes((m) => m + 3);
    setRingPercent((p) => Math.min(100, p + 5));
    setBanditTick((t) => t + 1);
    setLedgerTick((t) => t + 1);
  };

  const handleOneMinuteGlance = () => {
    engineRef.current.recordInterventionFeedback(
      telemetry,
      prediction.recommendedArm,
      {
        lockedWithin8s: false,
        conversationalGestureReturn: false,
        dismissedAndScrolledOver30s: false,
      }
    );
    setBanditTick((t) => t + 1);
  };

  return (
    <div className="min-h-screen w-full max-w-md mx-auto bg-surface flex flex-col justify-between pb-24">
      <main>
        {activeTab === 'presence' && (
          <PresenceRingDashboard
            telemetry={telemetry}
            prediction={prediction}
            presentMinutes={presentMinutes}
            ringPercent={ringPercent}
            onToggleWorkOverride={() =>
              setTelemetry((p) => ({
                ...p,
                workOverrideActive: !p.workOverrideActive,
              }))
            }
            onToggleStepOutPass={() =>
              setTelemetry((p) => ({
                ...p,
                stepOutPassActive: !p.stepOutPassActive,
              }))
            }
            onOpenFrictionPrompt={() => setFrictionOpen(true)}
            onOpenTelemetryLab={() => setLabOpen(true)}
          />
        )}

        {activeTab === 'pacts' && <SharedPactsView />}

        {activeTab === 'reflect' && (
          <MorningReflectionView
            summary={morningSummary}
            powerState={prediction.powerState}
            permissions={permissions}
            onTogglePermission={handleTogglePermission}
          />
        )}
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />

      <MindfulFrictionOverlay
        open={frictionOpen}
        peerName={telemetry.pactPeerName ?? "Alex's Pixel"}
        prediction={prediction}
        onClose={() => setFrictionOpen(false)}
        onPocketNow={handlePocketNow}
        onOneMinuteGlance={handleOneMinuteGlance}
      />

      <TelemetryLabDrawer
        open={labOpen}
        telemetry={telemetry}
        prediction={prediction}
        keyringEpoch={morningSummary.keyringEpoch}
        onClose={() => setLabOpen(false)}
        onUpdateTelemetry={(patch) =>
          setTelemetry((prev) => ({
            ...prev,
            ...patch,
            timestampMs: Date.now(),
          }))
        }
        onRotateKeyring={() => {
          offlineSyncRef.current.rotateKeyrings();
          setLedgerTick((t) => t + 1);
        }}
      />
    </div>
  );
}

export default App;
