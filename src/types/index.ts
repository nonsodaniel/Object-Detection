export type ModelName = 'coco-ssd' | 'blazeface' | 'hand-pose' | 'pose-detection';

export type ModelStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface ModelConfig {
  name: ModelName;
  label: string;
  description: string;
  accentColor: string;
  icon: string;
}

export interface Keypoint {
  x: number;
  y: number;
  z?: number;
  score?: number;
  name?: string;
}

export interface DetectionResult {
  id: string;
  model: ModelName;
  label: string;
  confidence: number;
  bbox?: [number, number, number, number]; // [x, y, width, height]
  keypoints?: Keypoint[];
  gesture?: string;
  timestamp: number;
}

export interface DetectionStats {
  fps: number;
  frameCount: number;
  classCounts: Record<string, number>;
  avgConfidence: number;
  totalDetections: number;
}

export interface AppSettings {
  confidenceThreshold: number;
  showLabels: boolean;
  showConfidence: boolean;
  showKeypoints: boolean;
  showBoundingBox: boolean;
  mirrorCamera: boolean;
  cameraFacing: 'user' | 'environment';
  darkMode: boolean;
  logEnabled: boolean;
  maxLogEntries: number;
}

export type LoadingState = Record<ModelName, ModelStatus>;

export const MODEL_CONFIGS: ModelConfig[] = [
  {
    name: 'coco-ssd',
    label: 'COCO-SSD',
    description: 'Detects 80 object classes (people, cars, animals…)',
    accentColor: '#00ff88',
    icon: 'boxes',
  },
  {
    name: 'blazeface',
    label: 'BlazeFace',
    description: 'Ultra-fast face detection with 6 facial landmarks',
    accentColor: '#ff6b6b',
    icon: 'smile',
  },
  {
    name: 'hand-pose',
    label: 'Hand Pose',
    description: 'MediaPipe 21-point hand skeleton + gesture recognition',
    accentColor: '#4ecdc4',
    icon: 'hand',
  },
  {
    name: 'pose-detection',
    label: 'MoveNet',
    description: 'Real-time full body pose estimation (17 keypoints)',
    accentColor: '#ffe66d',
    icon: 'person-standing',
  },
];

export const DEFAULT_SETTINGS: AppSettings = {
  confidenceThreshold: 0.5,
  showLabels: true,
  showConfidence: true,
  showKeypoints: true,
  showBoundingBox: true,
  mirrorCamera: true,
  cameraFacing: 'user',
  darkMode: true,
  logEnabled: true,
  maxLogEntries: 50,
};
