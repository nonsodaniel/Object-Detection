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

export interface PostureAnalysis {
  score: number;    // 0–100, 100 = perfect posture
  issues: string[]; // e.g. ['Uneven shoulders', 'Head tilted']
}

export interface WristAnalysis {
  angle: number;                         // degrees of lateral deviation
  riskLevel: 'low' | 'medium' | 'high';
}

export interface DetectionResult {
  id: string;
  model: ModelName;
  label: string;
  confidence: number;
  bbox?: [number, number, number, number]; // [x, y, width, height]
  keypoints?: Keypoint[];
  gesture?: string;
  actions?: string[];
  postureAnalysis?: PostureAnalysis;
  wristAnalysis?: WristAnalysis;
  timestamp: number;
}

export interface DetectionStats {
  fps: number;
  frameCount: number;
  classCounts: Record<string, number>;
  avgConfidence: number;
  totalDetections: number;
  postureScore?: number;
  postureIssues?: string[];
  wristRisk?: 'low' | 'medium' | 'high';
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
  maxInferenceFps: number;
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
    description: 'MediaPipe 21-point hand skeleton + gesture + RSI analysis',
    accentColor: '#4ecdc4',
    icon: 'hand',
  },
  {
    name: 'pose-detection',
    label: 'MoveNet',
    description: 'Real-time full body pose + posture scoring (17 keypoints)',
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
  maxInferenceFps: 15,
};
