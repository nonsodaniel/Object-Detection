import { useState, useRef, useCallback } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as cocossd from '@tensorflow-models/coco-ssd';
import { LoadingState, ModelName } from '../types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyModel = any;

export interface LoadedModels {
  cocoSsd: cocossd.ObjectDetection | null;
  blazeface: AnyModel;
  handPose: AnyModel;
  poseDetection: AnyModel;
}

const INITIAL_LOADING_STATE: LoadingState = {
  'coco-ssd': 'idle',
  'blazeface': 'idle',
  'hand-pose': 'idle',
  'pose-detection': 'idle',
};

export function useModels() {
  const [loadingState, setLoadingState] = useState<LoadingState>(INITIAL_LOADING_STATE);
  const modelsRef = useRef<LoadedModels>({
    cocoSsd: null,
    blazeface: null,
    handPose: null,
    poseDetection: null,
  });

  const setStatus = useCallback((model: ModelName, status: LoadingState[ModelName]) => {
    setLoadingState((prev) => ({ ...prev, [model]: status }));
  }, []);

  const ensureTF = async () => {
    await tf.ready();
  };

  const loadCocoSsd = useCallback(async () => {
    if (modelsRef.current.cocoSsd) return;
    setStatus('coco-ssd', 'loading');
    try {
      await ensureTF();
      modelsRef.current.cocoSsd = await cocossd.load({ base: 'lite_mobilenet_v2' });
      setStatus('coco-ssd', 'ready');
    } catch (e) {
      console.error('[coco-ssd] load error:', e);
      setStatus('coco-ssd', 'error');
    }
  }, [setStatus]);

  const loadBlazeface = useCallback(async () => {
    if (modelsRef.current.blazeface) return;
    setStatus('blazeface', 'loading');
    try {
      await ensureTF();
      const mod = await import('@tensorflow-models/blazeface');
      modelsRef.current.blazeface = await mod.load();
      setStatus('blazeface', 'ready');
    } catch (e) {
      console.error('[blazeface] load error:', e);
      setStatus('blazeface', 'error');
    }
  }, [setStatus]);

  const loadHandPose = useCallback(async () => {
    if (modelsRef.current.handPose) return;
    setStatus('hand-pose', 'loading');
    try {
      await ensureTF();
      const handPoseDetection = await import('@tensorflow-models/hand-pose-detection');
      const model = handPoseDetection.SupportedModels.MediaPipeHands;
      modelsRef.current.handPose = await handPoseDetection.createDetector(model, {
        runtime: 'tfjs',
        modelType: 'lite',
        maxHands: 2,
      });
      setStatus('hand-pose', 'ready');
    } catch (e) {
      console.error('[hand-pose] load error:', e);
      setStatus('hand-pose', 'error');
    }
  }, [setStatus]);

  const loadPoseDetection = useCallback(async () => {
    if (modelsRef.current.poseDetection) return;
    setStatus('pose-detection', 'loading');
    try {
      await ensureTF();
      const poseDetection = await import('@tensorflow-models/pose-detection');
      const model = poseDetection.SupportedModels.MoveNet;
      modelsRef.current.poseDetection = await poseDetection.createDetector(model, {
        modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING,
      });
      setStatus('pose-detection', 'ready');
    } catch (e) {
      console.error('[pose-detection] load error:', e);
      setStatus('pose-detection', 'error');
    }
  }, [setStatus]);

  const toggleModel = useCallback(
    async (name: ModelName, enabled: boolean) => {
      if (!enabled) {
        // Dispose & unload
        switch (name) {
          case 'coco-ssd': modelsRef.current.cocoSsd = null; break;
          case 'blazeface': modelsRef.current.blazeface = null; break;
          case 'hand-pose':
            modelsRef.current.handPose?.dispose?.();
            modelsRef.current.handPose = null;
            break;
          case 'pose-detection':
            modelsRef.current.poseDetection?.dispose?.();
            modelsRef.current.poseDetection = null;
            break;
        }
        setStatus(name, 'idle');
        return;
      }
      switch (name) {
        case 'coco-ssd': await loadCocoSsd(); break;
        case 'blazeface': await loadBlazeface(); break;
        case 'hand-pose': await loadHandPose(); break;
        case 'pose-detection': await loadPoseDetection(); break;
      }
    },
    [loadCocoSsd, loadBlazeface, loadHandPose, loadPoseDetection, setStatus]
  );

  return { loadingState, models: modelsRef.current, toggleModel };
}
