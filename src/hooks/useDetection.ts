import { useRef, useCallback } from 'react';
import { DetectionResult, ModelName, AppSettings } from '../types';
import { recognizeGesture } from '../utils/gestureUtils';
import { analyzePosture, analyzeWrist } from '../utils/poseUtils';
import { analyzeActions } from '../utils/actionUtils';
import { drawAllDetections, clearCanvas } from '../utils/drawUtils';
import { LoadedModels } from './useModels';

let uid = 0;
const nextId = () => `d${uid++}`;

/**
 * Two independent loops:
 *  1. Draw loop  — RAF, synchronous, reads latestDetectionsRef
 *  2. Detect loop — async while-loop, capped at settings.maxInferenceFps
 *
 * Video is accessed via a getter each tick so remounting <Webcam> never
 * leaves the loop with a stale HTMLVideoElement reference.
 */
export function useDetection() {
  const activeRef    = useRef(false);
  const genRef       = useRef(0);
  const latestRef    = useRef<DetectionResult[]>([]);
  const drawRafRef   = useRef<number | null>(null);

  // Live-updatable config refs
  const getVideoRef  = useRef<(() => HTMLVideoElement | null | undefined) | null>(null);
  const modelsRef    = useRef<LoadedModels | null>(null);
  const enabledRef   = useRef<Set<ModelName>>(new Set());
  const settingsRef  = useRef<AppSettings | null>(null);
  const canvasRef    = useRef<HTMLCanvasElement | null>(null);
  const onResultRef  = useRef<((d: DetectionResult[], fps: number) => void) | null>(null);
  const camActiveRef = useRef(true);

  const fpsFramesRef = useRef<number[]>([]);
  const computeFPS = (): number => {
    const now = performance.now();
    fpsFramesRef.current = fpsFramesRef.current.filter(t => now - t < 1000);
    fpsFramesRef.current.push(now);
    return fpsFramesRef.current.length;
  };

  // ── Draw loop — synchronous, never awaits ─────────────────────────────────
  const drawLoop = useCallback((gen: number) => {
    if (!activeRef.current || genRef.current !== gen) return;

    if (camActiveRef.current) {
      const canvas   = canvasRef.current;
      const settings = settingsRef.current;
      const video    = getVideoRef.current?.();
      if (canvas && settings && video && video.readyState >= 2) {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        if (canvas.width !== vw)  canvas.width  = vw;
        if (canvas.height !== vh) canvas.height = vh;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          clearCanvas(ctx, vw, vh);
          drawAllDetections(ctx, latestRef.current, settings);
        }
      }
    }

    drawRafRef.current = requestAnimationFrame(() => drawLoop(gen));
  }, []);

  // ── Detection loop — async, FPS-capped ───────────────────────────────────
  const detectionLoop = useCallback(async (gen: number) => {
    while (activeRef.current && genRef.current === gen) {
      const models   = modelsRef.current;
      const enabled  = enabledRef.current;
      const settings = settingsRef.current;
      const video    = getVideoRef.current?.();

      // Pause when tab is hidden — no point burning CPU
      if (document.hidden) {
        await sleep(500);
        continue;
      }

      if (camActiveRef.current && models && settings && video && video.readyState >= 2) {
        const frameStart = performance.now();
        const detections = await runAllModels(video, models, enabled, settings);

        if (genRef.current === gen) {
          latestRef.current = detections;
          onResultRef.current?.(detections, computeFPS());
        }

        // FPS cap: sleep for however long remains of the target frame budget
        const targetMs  = 1000 / (settings.maxInferenceFps || 15);
        const elapsed   = performance.now() - frameStart;
        const remaining = targetMs - elapsed;
        if (remaining > 4) await sleep(remaining);
        else await yieldToBrowser();

      } else if (!camActiveRef.current) {
        latestRef.current = [];
        await sleep(200); // idle cheaply when camera is off
      } else {
        await sleep(100); // models / video not ready yet
      }
    }
  }, []);

  // ── Public API ─────────────────────────────────────────────────────────────
  const start = useCallback((
    getVideo: () => HTMLVideoElement | null | undefined,
    canvas:   HTMLCanvasElement,
    models:   LoadedModels,
    enabled:  Set<ModelName>,
    settings: AppSettings,
    onResult: (d: DetectionResult[], fps: number) => void,
  ) => {
    genRef.current   += 1;
    const gen         = genRef.current;

    getVideoRef.current  = getVideo;
    canvasRef.current    = canvas;
    modelsRef.current    = models;
    enabledRef.current   = enabled;
    settingsRef.current  = settings;
    onResultRef.current  = onResult;
    activeRef.current    = true;

    requestAnimationFrame(() => drawLoop(gen));
    detectionLoop(gen);
  }, [drawLoop, detectionLoop]);

  /** Update live config without restarting either loop. */
  const update = useCallback((
    models:    LoadedModels,
    enabled:   Set<ModelName>,
    settings:  AppSettings,
    camActive?: boolean,
  ) => {
    modelsRef.current   = models;
    enabledRef.current  = enabled;
    settingsRef.current = settings;
    if (camActive !== undefined) camActiveRef.current = camActive;
  }, []);

  const stop = useCallback(() => {
    activeRef.current = false;
    if (drawRafRef.current) {
      cancelAnimationFrame(drawRafRef.current);
      drawRafRef.current = null;
    }
  }, []);

  return { start, stop, update };
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function yieldToBrowser(): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, 0));
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runAllModels(
  video:    HTMLVideoElement,
  models:   LoadedModels,
  enabled:  Set<ModelName>,
  settings: AppSettings,
): Promise<DetectionResult[]> {
  const detections: DetectionResult[] = [];
  const now = Date.now();
  const threshold = settings.confidenceThreshold;

  const tasks: Promise<void>[] = [];

  if (enabled.has('coco-ssd') && models.cocoSsd) {
    tasks.push(
      models.cocoSsd.detect(video).then(preds => {
        preds
          .filter(p => p.score >= threshold)
          .forEach(p => detections.push({
            id: nextId(), model: 'coco-ssd', label: p.class,
            confidence: p.score,
            bbox: p.bbox as [number, number, number, number],
            timestamp: now,
          }));
      }).catch(() => {})
    );
  }

  if (enabled.has('blazeface') && models.blazeface) {
    tasks.push(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (models.blazeface.estimateFaces(video, false) as Promise<any[]>).then(faces => {
        faces
          .filter((f: { probability: number[] }) => (f.probability?.[0] ?? 0) >= threshold)
          .forEach((f: { topLeft: number[]; bottomRight: number[]; probability: number[]; landmarks?: number[][] }) => {
            const [x1, y1] = f.topLeft;
            const [x2, y2] = f.bottomRight;
            if (x2 > x1 && y2 > y1) {
              detections.push({
                id: nextId(), model: 'blazeface', label: 'Face',
                confidence: f.probability[0],
                bbox: [x1, y1, x2 - x1, y2 - y1],
                keypoints: f.landmarks?.map(([x, y]) => ({ x, y })),
                timestamp: now,
              });
            }
          });
      }).catch(() => {})
    );
  }

  if (enabled.has('hand-pose') && models.handPose) {
    tasks.push(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (models.handPose.estimateHands(video) as Promise<any[]>).then(hands => {
        hands.forEach((hand: {
          keypoints: { x: number; y: number; name?: string; score?: number }[];
          handedness: string;
          score?: number;
        }) => {
          const kps = hand.keypoints.map(kp => ({
            x: kp.x, y: kp.y, name: kp.name, score: kp.score,
          }));
          detections.push({
            id: nextId(), model: 'hand-pose',
            label: `${hand.handedness ?? 'Unknown'} Hand`,
            confidence: hand.score ?? 0.9,
            keypoints: kps,
            gesture: recognizeGesture(kps) ?? undefined,
            wristAnalysis: analyzeWrist(kps),
            timestamp: now,
          });
        });
      }).catch(() => {})
    );
  }

  if (enabled.has('pose-detection') && models.poseDetection) {
    tasks.push(
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (models.poseDetection.estimatePoses(video) as Promise<any[]>).then(poses => {
        poses.forEach((pose: {
          keypoints: { x: number; y: number; name?: string; score?: number }[];
          score?: number;
        }) => {
          const kps = pose.keypoints.map(kp => ({
            x: kp.x, y: kp.y, name: kp.name, score: kp.score,
          }));
          detections.push({
            id: nextId(), model: 'pose-detection', label: 'Person',
            confidence: pose.score ?? 0.9,
            keypoints: kps,
            postureAnalysis: analyzePosture(kps),
            actions: analyzeActions(kps),
            timestamp: now,
          });
        });
      }).catch(() => {})
    );
  }

  await Promise.all(tasks);
  return detections;
}
