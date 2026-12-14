import { useRef, useCallback } from 'react';
import { DetectionResult, ModelName, AppSettings } from '../types';
import { recognizeGesture } from '../utils/gestureUtils';
import { LoadedModels } from './useModels';

let uid = 0;
const nextId = () => `d${uid++}`;

export function useDetection() {
  const rafRef = useRef<number | null>(null);
  const runningRef = useRef(false);
  const fpsFramesRef = useRef<number[]>([]);

  // Use refs so the RAF loop always sees fresh values without being recreated
  const modelsRef = useRef<LoadedModels | null>(null);
  const enabledRef = useRef<Set<ModelName>>(new Set());
  const settingsRef = useRef<AppSettings | null>(null);
  const onResultRef = useRef<((detections: DetectionResult[], fps: number) => void) | null>(null);

  const computeFPS = (): number => {
    const now = performance.now();
    fpsFramesRef.current.push(now);
    fpsFramesRef.current = fpsFramesRef.current.filter((t) => now - t < 1000);
    return fpsFramesRef.current.length;
  };

  const runFrame = useCallback(async (video: HTMLVideoElement) => {
    if (!runningRef.current) return;
    const models = modelsRef.current;
    const enabled = enabledRef.current;
    const settings = settingsRef.current;
    const cb = onResultRef.current;
    if (!models || !settings || !cb) {
      rafRef.current = requestAnimationFrame(() => runFrame(video));
      return;
    }

    const detections: DetectionResult[] = [];
    const now = Date.now();
    const threshold = settings.confidenceThreshold;

    // ── COCO-SSD ──────────────────────────────────────────────
    if (enabled.has('coco-ssd') && models.cocoSsd) {
      try {
        const preds = await models.cocoSsd.detect(video);
        preds
          .filter((p) => p.score >= threshold)
          .forEach((p) => {
            detections.push({
              id: nextId(),
              model: 'coco-ssd',
              label: p.class,
              confidence: p.score,
              bbox: p.bbox as [number, number, number, number],
              timestamp: now,
            });
          });
      } catch { /* model not ready yet */ }
    }

    // ── BlazeFace ─────────────────────────────────────────────
    if (enabled.has('blazeface') && models.blazeface) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const faces: any[] = await models.blazeface.estimateFaces(video, false);
        faces
          .filter((f) => f.probability[0] >= threshold)
          .forEach((f) => {
            const [x1, y1] = f.topLeft as [number, number];
            const [x2, y2] = f.bottomRight as [number, number];
            detections.push({
              id: nextId(),
              model: 'blazeface',
              label: 'Face',
              confidence: f.probability[0] as number,
              bbox: [x1, y1, x2 - x1, y2 - y1],
              keypoints: (f.landmarks as number[][])?.map(([x, y]) => ({ x, y })),
              timestamp: now,
            });
          });
      } catch { /* model not ready yet */ }
    }

    // ── Hand Pose ─────────────────────────────────────────────
    if (enabled.has('hand-pose') && models.handPose) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const hands: any[] = await models.handPose.estimateHands(video);
        hands.forEach((hand) => {
          const kps = hand.keypoints.map((kp: { x: number; y: number; name?: string; score?: number }) => ({
            x: kp.x,
            y: kp.y,
            name: kp.name,
            score: kp.score,
          }));
          const gesture = recognizeGesture(kps);
          detections.push({
            id: nextId(),
            model: 'hand-pose',
            label: `${hand.handedness} Hand`,
            confidence: hand.score ?? 0.9,
            keypoints: kps,
            gesture: gesture ?? undefined,
            timestamp: now,
          });
        });
      } catch { /* model not ready yet */ }
    }

    // ── MoveNet Pose ──────────────────────────────────────────
    if (enabled.has('pose-detection') && models.poseDetection) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const poses: any[] = await models.poseDetection.estimatePoses(video);
        poses.forEach((pose) => {
          detections.push({
            id: nextId(),
            model: 'pose-detection',
            label: 'Person',
            confidence: pose.score ?? 0.9,
            keypoints: pose.keypoints.map((kp: { x: number; y: number; name?: string; score?: number }) => ({
              x: kp.x,
              y: kp.y,
              name: kp.name,
              score: kp.score,
            })),
            timestamp: now,
          });
        });
      } catch { /* model not ready yet */ }
    }

    const fps = computeFPS();
    cb(detections, fps);
    rafRef.current = requestAnimationFrame(() => runFrame(video));
  }, []);

  const start = useCallback(
    (
      video: HTMLVideoElement,
      models: LoadedModels,
      enabled: Set<ModelName>,
      settings: AppSettings,
      onResult: (detections: DetectionResult[], fps: number) => void
    ) => {
      modelsRef.current = models;
      enabledRef.current = enabled;
      settingsRef.current = settings;
      onResultRef.current = onResult;

      if (runningRef.current) return; // already running; just updated refs
      runningRef.current = true;
      rafRef.current = requestAnimationFrame(() => runFrame(video));
    },
    [runFrame]
  );

  /** Update live config without restarting the loop */
  const update = useCallback(
    (models: LoadedModels, enabled: Set<ModelName>, settings: AppSettings) => {
      modelsRef.current = models;
      enabledRef.current = enabled;
      settingsRef.current = settings;
    },
    []
  );

  const stop = useCallback(() => {
    runningRef.current = false;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  return { start, stop, update };
}
