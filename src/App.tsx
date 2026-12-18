import React, { useState, useRef, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import {
  ModelName, DetectionResult, AppSettings, DetectionStats,
  DEFAULT_SETTINGS,
} from './types';
import { useModels } from './hooks/useModels';
import { useDetection } from './hooks/useDetection';
import { exportAsJSON, exportAsCSV, captureScreenshot } from './utils/exportUtils';
import Header from './components/Header';
import CameraView from './components/CameraView';
import ControlPanel from './components/ControlPanel';
import StatsPanel from './components/StatsPanel';
import DetectionLog from './components/DetectionLog';

const INITIAL_STATS: DetectionStats = {
  fps: 0,
  frameCount: 0,
  classCounts: {},
  avgConfidence: 0,
  totalDetections: 0,
};

export default function App() {
  // ── Settings ──────────────────────────────────────────────────────────────
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = localStorage.getItem('odl-settings');
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const patchSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem('odl-settings', JSON.stringify(next));
      return next;
    });
  }, []);

  // Dark mode
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.darkMode);
  }, [settings.darkMode]);

  // ── Models ────────────────────────────────────────────────────────────────
  const { loadingState, models, toggleModel } = useModels();
  const [enabledModels, setEnabledModels] = useState<Set<ModelName>>(
    new Set(['coco-ssd'] as ModelName[])
  );

  // Auto-load COCO-SSD on mount
  useEffect(() => {
    toggleModel('coco-ssd', true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleToggleModel = useCallback(
    (name: ModelName) => {
      const next = new Set(enabledModels);
      const enabling = !next.has(name);
      enabling ? next.add(name) : next.delete(name);
      setEnabledModels(next);
      toggleModel(name, enabling);
    },
    [enabledModels, toggleModel]
  );

  // ── Camera ────────────────────────────────────────────────────────────────
  const webcamRef = useRef<Webcam>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cameraActive, setCameraActive] = useState(false);

  // Stable getter so the detection loop always reads the current video element,
  // even after <Webcam> remounts when the camera is toggled back on.
  const getVideo = useCallback(
    () => webcamRef.current?.video ?? null,
    []
  );

  // ── Detection ─────────────────────────────────────────────────────────────
  const [currentDetections, setCurrentDetections] = useState<DetectionResult[]>([]);
  const [stats, setStats] = useState<DetectionStats>(INITIAL_STATS);
  const [log, setLog] = useState<DetectionResult[]>([]);

  const frameCountRef  = useRef(0);
  const confSumRef     = useRef(0);
  const confCountRef   = useRef(0);
  const classCountsRef = useRef<Record<string, number>>({});

  const { start, stop, update } = useDetection();

  // Keep detection engine in sync with latest settings/models/camera state
  useEffect(() => {
    update(models, enabledModels, settings, cameraActive);
  }, [models, enabledModels, settings, cameraActive, update]);

  const settingsRef = useRef(settings);
  useEffect(() => { settingsRef.current = settings; }, [settings]);

  // Stable callback — empty deps so the detection hook never gets a stale reference.
  const onDetections = useCallback((detections: DetectionResult[], fps: number) => {
    const s = settingsRef.current;
    frameCountRef.current += 1;
    detections.forEach((d) => {
      confSumRef.current += d.confidence;
      confCountRef.current += 1;
      classCountsRef.current[d.label] = (classCountsRef.current[d.label] ?? 0) + 1;
    });

    // Extract RSI / posture signals from the latest detections
    const poseResult = detections.find(d => d.model === 'pose-detection' && d.postureAnalysis);
    const wristResults = detections.filter(d => d.model === 'hand-pose' && d.wristAnalysis);
    const worstWrist = wristResults.reduce<'low' | 'medium' | 'high'>((worst, d) => {
      const lvl = d.wristAnalysis!.riskLevel;
      if (lvl === 'high') return 'high';
      if (lvl === 'medium' && worst !== 'high') return 'medium';
      return worst;
    }, 'low');

    setCurrentDetections(detections);
    setStats({
      fps,
      frameCount: frameCountRef.current,
      classCounts: { ...classCountsRef.current },
      avgConfidence: confCountRef.current > 0 ? confSumRef.current / confCountRef.current : 0,
      totalDetections: detections.length,
      postureScore:  poseResult?.postureAnalysis?.score,
      postureIssues: poseResult?.postureAnalysis?.issues,
      wristRisk: wristResults.length > 0 ? worstWrist : undefined,
    });

    if (s.logEnabled && detections.length > 0) {
      setLog((prev) => [...prev, ...detections].slice(-s.maxLogEntries));
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Detection loop starts once on mount.
  // Camera toggle pauses/resumes via the `update` ref mechanism.
  // `getVideo` is a stable getter — survives Webcam remounts.
  const startTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const tryStart = () => {
      const video  = getVideo();
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState >= 2) {
        start(getVideo, canvas, models, enabledModels, settings, onDetections);
      } else {
        startTimerRef.current = setTimeout(tryStart, 300);
      }
    };
    tryStart();
    return () => {
      stop();
      if (startTimerRef.current) clearTimeout(startTimerRef.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Clear canvas immediately when camera is turned off
  useEffect(() => {
    if (!cameraActive) {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
  }, [cameraActive]);

  // ── Gestures & Actions ────────────────────────────────────────────────────
  const currentGestures = currentDetections
    .filter((d) => d.model === 'hand-pose' && d.gesture)
    .map((d) => d.gesture!);

  const currentActions = currentDetections
    .filter((d) => d.model === 'pose-detection' && d.actions?.length)
    .flatMap((d) => d.actions!);

  // ── Actions ───────────────────────────────────────────────────────────────
  const handleScreenshot = useCallback(() => {
    const video = webcamRef.current?.video;
    const canvas = canvasRef.current;
    if (video && canvas) captureScreenshot(video, canvas);
  }, []);

  const handleExportJSON = useCallback(() => exportAsJSON(log), [log]);
  const handleExportCSV  = useCallback(() => exportAsCSV(log), [log]);
  const handleClearLog   = useCallback(() => {
    setLog([]);
    frameCountRef.current  = 0;
    confSumRef.current     = 0;
    confCountRef.current   = 0;
    classCountsRef.current = {};
    setStats(INITIAL_STATS);
  }, []);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-surface-950 text-white font-sans">
      <Header
        fps={stats.fps}
        darkMode={settings.darkMode}
        onToggleDark={() => patchSettings({ darkMode: !settings.darkMode })}
        activeModels={enabledModels.size}
        totalDetections={stats.totalDetections}
      />

      <main className="max-w-screen-2xl mx-auto px-3 py-4 md:px-5 md:py-5">
        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr_260px] gap-4 items-start">

          {/* Left: Controls */}
          <ControlPanel
            enabledModels={enabledModels}
            onToggleModel={handleToggleModel}
            loadingState={loadingState}
            settings={settings}
            onSettingsChange={patchSettings}
            onScreenshot={handleScreenshot}
            onExportJSON={handleExportJSON}
            onExportCSV={handleExportCSV}
            onClearLog={handleClearLog}
          />

          {/* Center: Camera */}
          <div className="flex flex-col items-center gap-4">
            <CameraView
              webcamRef={webcamRef}
              canvasRef={canvasRef}
              cameraActive={cameraActive}
              mirrored={settings.mirrorCamera}
              facingMode={settings.cameraFacing}
              onToggleCamera={() => setCameraActive((v) => !v)}
            />

            {/* Detection Log below camera on small screens */}
            <div className="w-full lg:hidden">
              <DetectionLog log={log} maxEntries={settings.maxLogEntries} />
            </div>
          </div>

          {/* Right: Stats + Log */}
          <div className="flex flex-col gap-4">
            <StatsPanel
              stats={stats}
              currentGestures={currentGestures}
              currentActions={currentActions}
              poseEnabled={enabledModels.has('pose-detection')}
            />
            <div className="hidden lg:block">
              <DetectionLog log={log} maxEntries={settings.maxLogEntries} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
