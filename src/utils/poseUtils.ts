import { Keypoint, PostureAnalysis, WristAnalysis } from '../types';

// ── Posture analysis (MoveNet keypoints, matched by name) ────────────────────

function byName(kps: Keypoint[], name: string): Keypoint | undefined {
  return kps.find(k => k.name === name);
}

/**
 * Analyses full-body posture from MoveNet 17-keypoint output.
 * Returns a 0–100 score (100 = ideal) and a list of detected issues.
 */
export function analyzePosture(keypoints: Keypoint[]): PostureAnalysis {
  const lShoulder = byName(keypoints, 'left_shoulder');
  const rShoulder = byName(keypoints, 'right_shoulder');
  if (!lShoulder || !rShoulder) return { score: 100, issues: [] };

  const lHip = byName(keypoints, 'left_hip');
  const rHip = byName(keypoints, 'right_hip');
  const nose  = byName(keypoints, 'nose');

  const issues: string[] = [];
  let deductions = 0;
  const shoulderWidth = Math.abs(lShoulder.x - rShoulder.x) || 1;

  // 1. Shoulder levelness
  const shoulderDrop = Math.abs(lShoulder.y - rShoulder.y) / shoulderWidth;
  if (shoulderDrop > 0.12) {
    issues.push('Uneven shoulders');
    deductions += 25;
  }

  // 2. Lateral lean (spine not vertical)
  if (lHip && rHip) {
    const sMidX = (lShoulder.x + rShoulder.x) / 2;
    const hMidX = (lHip.x + rHip.x) / 2;
    const lean  = Math.abs(sMidX - hMidX) / shoulderWidth;
    if (lean > 0.18) {
      issues.push('Leaning sideways');
      deductions += 25;
    }
  }

  // 3. Head tilt (nose too far from shoulder midpoint horizontally)
  if (nose) {
    const sMidX   = (lShoulder.x + rShoulder.x) / 2;
    const headTilt = Math.abs(nose.x - sMidX) / shoulderWidth;
    if (headTilt > 0.25) {
      issues.push('Head tilted');
      deductions += 20;
    }

    // 4. Forward-head posture: nose y close to or below shoulder y in frontal view
    const sMidY = (lShoulder.y + rShoulder.y) / 2;
    const headDrop = nose.y - sMidY; // positive = nose has dropped toward shoulders
    if (headDrop > -(shoulderWidth * 0.1)) {
      issues.push('Forward head posture');
      deductions += 20;
    }
  }

  return { score: Math.max(0, 100 - deductions), issues };
}

// ── Wrist / RSI analysis (MediaPipe Hand 21-keypoint output) ─────────────────

/**
 * Estimates RSI risk from hand pose keypoints.
 * Measures lateral deviation of the hand axis from vertical —
 * extreme sideways angles suggest radial/ulnar wrist deviation.
 */
export function analyzeWrist(handKeypoints: Keypoint[]): WristAnalysis {
  if (handKeypoints.length < 10) return { angle: 0, riskLevel: 'low' };

  const wrist     = handKeypoints[0];   // WRIST
  const middleMcp = handKeypoints[9];   // MIDDLE_MCP
  if (!wrist || !middleMcp) return { angle: 0, riskLevel: 'low' };

  const dx = middleMcp.x - wrist.x;
  const dy = middleMcp.y - wrist.y;

  // Angle of the wrist-to-middle-MCP vector from vertical (0° = straight up/down)
  const angleFromVertical = Math.abs(Math.atan2(Math.abs(dx), Math.abs(dy)) * 180 / Math.PI);

  let riskLevel: 'low' | 'medium' | 'high' = 'low';
  if (angleFromVertical > 55) riskLevel = 'high';
  else if (angleFromVertical > 30) riskLevel = 'medium';

  return { angle: Math.round(angleFromVertical), riskLevel };
}
