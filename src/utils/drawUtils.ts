import { DetectionResult, ModelName } from '../types';

const MODEL_COLORS: Record<ModelName, string> = {
  'coco-ssd': '#00ff88',
  'blazeface': '#ff6b6b',
  'hand-pose': '#4ecdc4',
  'pose-detection': '#ffe66d',
};

// Distinct colors per COCO class for better visual differentiation
const COCO_CLASS_COLORS: Record<string, string> = {
  person: '#ff6b6b',
  car: '#4ecdc4',
  dog: '#ffe66d',
  cat: '#ff9ff3',
  bicycle: '#54a0ff',
  motorcycle: '#5f27cd',
  bus: '#ff9f43',
  truck: '#ee5a24',
  bird: '#0abde3',
  horse: '#f9ca24',
  cow: '#6ab04c',
  sheep: '#badc58',
  elephant: '#7ed6df',
  bear: '#e55039',
  zebra: '#f0f0f0',
  giraffe: '#f9ca24',
  backpack: '#a29bfe',
  umbrella: '#fd79a8',
  handbag: '#e17055',
  bottle: '#00cec9',
  chair: '#636e72',
  couch: '#b2bec3',
  laptop: '#6c5ce7',
  cell_phone: '#00b894',
  book: '#fdcb6e',
  clock: '#74b9ff',
};

function getObjectColor(label: string): string {
  return COCO_CLASS_COLORS[label] ?? '#00ff88';
}

function setupGlow(ctx: CanvasRenderingContext2D, color: string, blur = 10) {
  ctx.shadowBlur = blur;
  ctx.shadowColor = color;
}

function clearGlow(ctx: CanvasRenderingContext2D) {
  ctx.shadowBlur = 0;
}

export function clearCanvas(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.clearRect(0, 0, w, h);
}

// ─── COCO-SSD Object Detection ─────────────────────────────────────────────

export function drawObject(
  ctx: CanvasRenderingContext2D,
  d: DetectionResult,
  opts: { showLabels: boolean; showConfidence: boolean }
) {
  if (!d.bbox) return;
  const [x, y, w, h] = d.bbox;
  const color = getObjectColor(d.label);

  ctx.lineWidth = 2;
  setupGlow(ctx, color, 12);

  // Corner-style bounding box (more modern than full rect)
  const cs = Math.min(20, w * 0.2, h * 0.2); // corner size
  ctx.strokeStyle = color;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x + cs, y);
  ctx.lineTo(x, y);
  ctx.lineTo(x, y + cs);
  // Top-right
  ctx.moveTo(x + w - cs, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + cs);
  // Bottom-left
  ctx.moveTo(x, y + h - cs);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + cs, y + h);
  // Bottom-right
  ctx.moveTo(x + w - cs, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y + h - cs);
  ctx.stroke();

  // Subtle fill
  ctx.fillStyle = color + '18';
  ctx.fillRect(x, y, w, h);

  if (opts.showLabels) {
    const pct = (d.confidence * 100).toFixed(0);
    const text = opts.showConfidence ? `${d.label}  ${pct}%` : d.label;
    ctx.font = '600 13px Inter, sans-serif';
    const tw = ctx.measureText(text).width;
    const ph = 22;

    ctx.fillStyle = color;
    roundRect(ctx, x, y - ph - 2, tw + 14, ph, 4, true, false);

    ctx.fillStyle = '#000';
    ctx.shadowBlur = 0;
    ctx.fillText(text, x + 7, y - 8);
  }

  clearGlow(ctx);
}

// ─── BlazeFace ──────────────────────────────────────────────────────────────

export function drawFace(
  ctx: CanvasRenderingContext2D,
  d: DetectionResult,
  opts: { showLabels: boolean; showKeypoints: boolean; showConfidence: boolean }
) {
  if (!d.bbox) return;
  const [x, y, w, h] = d.bbox;
  const color = MODEL_COLORS['blazeface'];

  ctx.lineWidth = 2;
  setupGlow(ctx, color, 10);
  ctx.strokeStyle = color;

  // Rounded rect face box
  ctx.beginPath();
  roundRect(ctx, x, y, w, h, 8, false, true);

  ctx.fillStyle = color + '15';
  roundRect(ctx, x, y, w, h, 8, true, false);

  if (opts.showLabels) {
    const pct = (d.confidence * 100).toFixed(0);
    const text = opts.showConfidence ? `Face  ${pct}%` : 'Face';
    ctx.font = '600 13px Inter, sans-serif';
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = color;
    roundRect(ctx, x, y - 24, tw + 14, 22, 4, true, false);
    ctx.fillStyle = '#000';
    ctx.shadowBlur = 0;
    ctx.fillText(text, x + 7, y - 8);
  }

  if (opts.showKeypoints && d.keypoints) {
    d.keypoints.forEach((kp) => {
      ctx.beginPath();
      ctx.arc(kp.x, kp.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = color;
      setupGlow(ctx, color, 6);
      ctx.fill();
    });
  }

  clearGlow(ctx);
}

// ─── Hand Pose ──────────────────────────────────────────────────────────────

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],             // thumb
  [0, 5], [5, 6], [6, 7], [7, 8],             // index
  [5, 9], [9, 10], [10, 11], [11, 12],         // middle
  [9, 13], [13, 14], [14, 15], [15, 16],       // ring
  [13, 17], [17, 18], [18, 19], [19, 20],      // pinky
  [0, 17], [0, 5],                             // palm
];

const FINGER_COLORS = ['#ff6b6b', '#ffa07a', '#4ecdc4', '#45b7d1', '#96ceb4'];

export function drawHand(
  ctx: CanvasRenderingContext2D,
  d: DetectionResult,
  opts: { showLabels: boolean; showKeypoints: boolean }
) {
  if (!d.keypoints?.length) return;
  const kps = d.keypoints;
  const color = MODEL_COLORS['hand-pose'];

  // Draw palm connections
  HAND_CONNECTIONS.forEach(([i, j]) => {
    const a = kps[i];
    const b = kps[j];
    if (!a || !b) return;
    // Color by finger group
    const fingerIdx = Math.floor(i / 4);
    const c = FINGER_COLORS[Math.min(fingerIdx, 4)];
    ctx.strokeStyle = c + 'cc';
    ctx.lineWidth = 2;
    setupGlow(ctx, c, 4);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  });

  // Draw keypoints
  if (opts.showKeypoints) {
    kps.forEach((kp, i) => {
      const isWrist = i === 0;
      const isTip = [4, 8, 12, 16, 20].includes(i);
      const r = isWrist ? 7 : isTip ? 5 : 3;
      ctx.beginPath();
      ctx.arc(kp.x, kp.y, r, 0, Math.PI * 2);
      ctx.fillStyle = isWrist ? '#fff' : isTip ? color : color + 'aa';
      setupGlow(ctx, color, isWrist ? 10 : 4);
      ctx.fill();
    });
  }

  // Gesture label
  if (opts.showLabels && d.gesture) {
    const wrist = kps[0];
    ctx.font = 'bold 15px Inter, sans-serif';
    const text = d.gesture;
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = color + 'dd';
    roundRect(ctx, wrist.x - tw / 2 - 8, wrist.y - 48, tw + 16, 26, 6, true, false);
    ctx.fillStyle = '#000';
    ctx.shadowBlur = 0;
    ctx.fillText(text, wrist.x - tw / 2, wrist.y - 30);
  }

  clearGlow(ctx);
}

// ─── MoveNet Pose ───────────────────────────────────────────────────────────

const POSE_CONNECTIONS: [number, number][] = [
  [0, 1], [0, 2], [1, 3], [2, 4],   // head
  [5, 6],                             // shoulders
  [5, 7], [7, 9],                     // left arm
  [6, 8], [8, 10],                    // right arm
  [5, 11], [6, 12],                   // torso
  [11, 12],                           // hips
  [11, 13], [13, 15],                 // left leg
  [12, 14], [14, 16],                 // right leg
];

const POSE_SEGMENT_COLORS: Partial<Record<string, string>> = {
  head: '#ffe66d',
  arms: '#ff6b9d',
  torso: '#4ecdc4',
  legs: '#54a0ff',
};

function poseSegmentColor(i: number, j: number): string {
  const idx = Math.min(i, j);
  if (idx <= 4) return POSE_SEGMENT_COLORS.head!;
  if (idx <= 10) return POSE_SEGMENT_COLORS.arms!;
  if (idx <= 12) return POSE_SEGMENT_COLORS.torso!;
  return POSE_SEGMENT_COLORS.legs!;
}

export function drawPose(
  ctx: CanvasRenderingContext2D,
  d: DetectionResult,
  opts: { showKeypoints: boolean }
) {
  if (!d.keypoints?.length) return;
  const kps = d.keypoints;
  const minScore = 0.3;

  POSE_CONNECTIONS.forEach(([i, j]) => {
    const a = kps[i];
    const b = kps[j];
    if (!a || !b) return;
    if ((a.score ?? 1) < minScore || (b.score ?? 1) < minScore) return;
    const c = poseSegmentColor(i, j);
    ctx.strokeStyle = c;
    ctx.lineWidth = 3;
    setupGlow(ctx, c, 6);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  });

  if (opts.showKeypoints) {
    kps.forEach((kp) => {
      if ((kp.score ?? 1) < minScore) return;
      ctx.beginPath();
      ctx.arc(kp.x, kp.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = MODEL_COLORS['pose-detection'];
      setupGlow(ctx, MODEL_COLORS['pose-detection'], 8);
      ctx.fill();
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1;
      ctx.stroke();
    });
  }

  clearGlow(ctx);
}

// ─── Main draw dispatcher ───────────────────────────────────────────────────

export function drawAllDetections(
  ctx: CanvasRenderingContext2D,
  detections: DetectionResult[],
  opts: {
    showLabels: boolean;
    showConfidence: boolean;
    showKeypoints: boolean;
    showBoundingBox: boolean;
  }
) {
  ctx.textBaseline = 'middle';
  detections.forEach((d) => {
    switch (d.model) {
      case 'coco-ssd':
        if (opts.showBoundingBox) drawObject(ctx, d, opts);
        break;
      case 'blazeface':
        drawFace(ctx, d, opts);
        break;
      case 'hand-pose':
        drawHand(ctx, d, opts);
        break;
      case 'pose-detection':
        drawPose(ctx, d, opts);
        break;
    }
  });
}

// ─── Utility ────────────────────────────────────────────────────────────────

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: boolean,
  stroke: boolean
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}
