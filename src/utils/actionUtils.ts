import { Keypoint } from '../types';

// Use score-filtered lookup — skip keypoints MoveNet isn't confident about
function byName(kps: Keypoint[], name: string, minScore = 0.25): Keypoint | undefined {
  return kps.find(k => k.name === name && (k.score ?? 1) >= minScore);
}
function dist2D(a: Keypoint, b: Keypoint) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// ── Keypoint history for temporal actions ────────────────────────────────────
const kpHistory: Keypoint[][] = [];
const MAX_HISTORY = 20;

export function clearActionHistory() { kpHistory.length = 0; }

// ── Main entry point ─────────────────────────────────────────────────────────
export function analyzeActions(keypoints: Keypoint[]): string[] {
  kpHistory.push(keypoints);
  if (kpHistory.length > MAX_HISTORY) kpHistory.shift();

  const kps = keypoints;
  const actions: string[] = [];

  const lShoulder = byName(kps, 'left_shoulder');
  const rShoulder = byName(kps, 'right_shoulder');
  if (!lShoulder || !rShoulder) return actions;

  const lWrist = byName(kps, 'left_wrist');
  const rWrist = byName(kps, 'right_wrist');
  const lElbow = byName(kps, 'left_elbow');
  const rElbow = byName(kps, 'right_elbow');
  const lHip   = byName(kps, 'left_hip');
  const rHip   = byName(kps, 'right_hip');
  const nose   = byName(kps, 'nose');

  // sw = shoulder width in pixels (scales all thresholds to person's distance from camera)
  const sw    = Math.max(Math.abs(lShoulder.x - rShoulder.x), 40);
  const sMidY = (lShoulder.y + rShoulder.y) / 2;
  const sMidX = (lShoulder.x + rShoulder.x) / 2;

  // "Raised" = wrist is above its own shoulder (smaller y in image coords)
  const lUp = lWrist && lWrist.y < lShoulder.y;
  const rUp = rWrist && rWrist.y < rShoulder.y;

  // ── Temporal: Waving ────────────────────────────────────────────────────
  // Wrist oscillates left-right WHILE above shoulder. Noise floor = 2% of sw per frame.
  const wavingLeft  = isWaving(kpHistory, 'left_wrist',  'left_shoulder',  sw);
  const wavingRight = isWaving(kpHistory, 'right_wrist', 'right_shoulder', sw);
  if (wavingLeft || wavingRight) actions.push('Waving 👋');

  // ── Temporal: Nodding (nose bobs up-down) ────────────────────────────────
  if (oscillates(kpHistory, 'nose', 'y', sw * 0.025, 2, 5)) actions.push('Nodding 🙂');

  // ── Temporal: Head Shake (nose moves left-right) ─────────────────────────
  if (oscillates(kpHistory, 'nose', 'x', sw * 0.04, 2, 5)) actions.push('Shaking Head 🙅');

  // ── Temporal: Laughing (shoulders bob rapidly) ───────────────────────────
  if (shoulderBob(kpHistory, sw)) actions.push('Laughing 😂');

  const isWav = wavingLeft || wavingRight;

  // ── Static: Arms Raised / T-Pose / Reaching Up ──────────────────────────
  if (!isWav) {
    if (lUp && rUp) {
      // T-Pose: elbows stay near shoulder height while wrists are up
      const lHoriz = lElbow && Math.abs(lElbow.y - lShoulder.y) < sw * 0.3;
      const rHoriz = rElbow && Math.abs(rElbow.y - rShoulder.y) < sw * 0.3;
      actions.push(lHoriz && rHoriz ? 'T-Pose ✈️' : 'Arms Raised 🙌');
    } else if (lUp || rUp) {
      const raisedWrist = (lUp ? lWrist : rWrist)!;
      const ownShoulder = lUp ? lShoulder : rShoulder;
      // Reaching up: wrist significantly above shoulder (> 0.5 sw)
      if (ownShoulder.y - raisedWrist.y > sw * 0.5) {
        actions.push('Reaching Up 🤲');
      } else {
        // Pointing: elbow near shoulder height, arm roughly horizontal
        const raisedElbow = lUp ? lElbow : rElbow;
        if (raisedElbow && Math.abs(raisedElbow.y - ownShoulder.y) < sw * 0.3) {
          actions.push('Pointing 👉');
        }
      }
    }
  }

  // ── Static: Clapping (wrists close together — any height) ───────────────
  if (lWrist && rWrist && dist2D(lWrist, rWrist) < sw * 0.4) {
    actions.push('Clapping 👏');
  }

  // ── Static: Hands on Hips ────────────────────────────────────────────────
  if (lWrist && rWrist && lHip && rHip && !lUp && !rUp) {
    if (dist2D(lWrist, lHip) < sw * 0.5 && dist2D(rWrist, rHip) < sw * 0.5) {
      actions.push('Hands on Hips 🫡');
    }
  }

  // ── Static: Leaning ──────────────────────────────────────────────────────
  if (nose) {
    const lean = (nose.x - sMidX) / sw;
    if      (lean >  0.35) actions.push('Leaning Right ↘️');
    else if (lean < -0.35) actions.push('Leaning Left ↙️');
  }

  // ── Static: Shrugging (elbows raised while wrists stay lower) ────────────
  if (lElbow && rElbow && lWrist && rWrist && !lUp && !rUp) {
    const lElbowAbove = lShoulder.y - lElbow.y; // positive = elbow above shoulder
    const rElbowAbove = rShoulder.y - rElbow.y;
    if (lElbowAbove > sw * 0.1 && rElbowAbove > sw * 0.1) {
      actions.push('Shrugging 🤷');
    }
  }

  return actions;
}

// ── Temporal helpers ─────────────────────────────────────────────────────────

/**
 * Waving: wrist was above its shoulder for most of the recent window
 * AND oscillated left-right at least `minChanges` times.
 */
function isWaving(
  history: Keypoint[][],
  wristName: string,
  shoulderName: string,
  sw: number,
  minChanges = 2,
  minFrames  = 5,
): boolean {
  if (history.length < minFrames) return false;
  const frames = history.slice(-(minFrames + 5));

  type P = { x: number; raised: boolean };
  const pts: P[] = [];
  for (const kps of frames) {
    const w = byName(kps, wristName);
    const s = byName(kps, shoulderName);
    if (w && s) pts.push({ x: w.x, raised: w.y < s.y });
  }

  if (pts.length < minFrames) return false;
  // At least half the frames must have the wrist raised
  if (pts.filter(p => p.raised).length < pts.length * 0.4) return false;

  // Count x direction reversals — noise floor = 2% of sw per frame
  const noiseFloor = sw * 0.02;
  let changes = 0, prevDir = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x;
    if (Math.abs(dx) < noiseFloor) continue;
    const dir = dx > 0 ? 1 : -1;
    if (prevDir !== 0 && dir !== prevDir) changes++;
    prevDir = dir;
  }
  return changes >= minChanges;
}

/**
 * Generic oscillation along `axis` for a named keypoint.
 * noiseFloor: minimum abs movement per frame to count (pixels).
 */
function oscillates(
  history: Keypoint[][],
  kpName: string,
  axis: 'x' | 'y',
  noiseFloor: number,
  minChanges = 2,
  minFrames  = 5,
): boolean {
  if (history.length < minFrames) return false;
  const frames = history.slice(-(minFrames + 5));
  const vals: number[] = [];
  for (const kps of frames) {
    const kp = byName(kps, kpName);
    if (kp) vals.push(axis === 'x' ? kp.x : kp.y);
  }
  if (vals.length < minFrames) return false;

  let changes = 0, prevDir = 0;
  for (let i = 1; i < vals.length; i++) {
    const d = vals[i] - vals[i - 1];
    if (Math.abs(d) < noiseFloor) continue;
    const dir = d > 0 ? 1 : -1;
    if (prevDir !== 0 && dir !== prevDir) changes++;
    prevDir = dir;
  }
  return changes >= minChanges;
}

/** Shoulder mid-point bobs rapidly (approximation for laughing). */
function shoulderBob(history: Keypoint[][], sw: number): boolean {
  if (history.length < 6) return false;
  const frames = history.slice(-8);
  const ys: number[] = [];
  for (const kps of frames) {
    const ls = byName(kps, 'left_shoulder');
    const rs = byName(kps, 'right_shoulder');
    if (ls && rs) ys.push((ls.y + rs.y) / 2);
  }
  if (ys.length < 5) return false;

  const noiseFloor = sw * 0.015; // very small threshold
  let changes = 0, prevDir = 0, totalAmp = 0;
  for (let i = 1; i < ys.length; i++) {
    const d = ys[i] - ys[i - 1];
    totalAmp += Math.abs(d);
    if (Math.abs(d) < noiseFloor) continue;
    const dir = d > 0 ? 1 : -1;
    if (prevDir !== 0 && dir !== prevDir) changes++;
    prevDir = dir;
  }
  // Needs ≥3 reversals AND total movement > 8% of shoulder width
  return changes >= 3 && totalAmp > sw * 0.08;
}
