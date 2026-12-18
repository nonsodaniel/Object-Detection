import { Keypoint } from '../types';

// MediaPipe Hand Model landmark indices
const WRIST = 0;
const THUMB_CMC = 1; const THUMB_MCP = 2; const THUMB_IP = 3; const THUMB_TIP = 4;
const INDEX_MCP = 5; const INDEX_PIP = 6; const INDEX_DIP = 7; const INDEX_TIP = 8;
const MIDDLE_MCP = 9; const MIDDLE_PIP = 10; const MIDDLE_DIP = 11; const MIDDLE_TIP = 12;
const RING_MCP = 13; const RING_PIP = 14; const RING_DIP = 15; const RING_TIP = 16;
const PINKY_MCP = 17; const PINKY_PIP = 18; const PINKY_DIP = 19; const PINKY_TIP = 20;

function dist(a: Keypoint, b: Keypoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Determines whether a finger is extended.
 * For thumb: checks horizontal spread from wrist.
 * For fingers 1-4: tip must be meaningfully above PIP (lower y value).
 */
function isExtended(kps: Keypoint[], tipIdx: number, pipIdx: number, mcpIdx: number): boolean {
  const tip = kps[tipIdx];
  const pip = kps[pipIdx];
  const mcp = kps[mcpIdx];
  if (!tip || !pip || !mcp) return false;
  if (tipIdx === THUMB_TIP) {
    // Thumb: compare horizontal distance from wrist
    const wrist = kps[WRIST];
    const thumbSpread = dist(tip, wrist);
    const mcpSpread = dist(mcp, wrist);
    return thumbSpread > mcpSpread * 1.1;
  }
  // For other fingers: tip must be above PIP by a threshold (10% of hand height)
  const handHeight = dist(kps[WRIST], kps[MIDDLE_MCP]) || 1;
  return pip.y - tip.y > handHeight * 0.1;
}

function fingers(kps: Keypoint[]): [boolean, boolean, boolean, boolean, boolean] {
  return [
    isExtended(kps, THUMB_TIP,  THUMB_IP,  THUMB_MCP),
    isExtended(kps, INDEX_TIP,  INDEX_PIP, INDEX_MCP),
    isExtended(kps, MIDDLE_TIP, MIDDLE_PIP,MIDDLE_MCP),
    isExtended(kps, RING_TIP,   RING_PIP,  RING_MCP),
    isExtended(kps, PINKY_TIP,  PINKY_PIP, PINKY_MCP),
  ];
}

export function recognizeGesture(keypoints: Keypoint[]): string | null {
  if (keypoints.length < 21) return null;

  const kps = keypoints;
  const [thumb, index, middle, ring, pinky] = fingers(kps);
  const handSize = dist(kps[WRIST], kps[MIDDLE_MCP]) || 1;

  // ── Closed fist ──────────────────────────────────────────────────────────
  if (!thumb && !index && !middle && !ring && !pinky) return 'Fist ✊';

  // ── All five open ────────────────────────────────────────────────────────
  if (thumb && index && middle && ring && pinky) return 'Open Hand 🖐️';

  // ── Thumb only ───────────────────────────────────────────────────────────
  if (thumb && !index && !middle && !ring && !pinky) {
    const thumbTip = kps[THUMB_TIP];
    const wrist = kps[WRIST];
    return thumbTip.y < wrist.y ? 'Thumbs Up 👍' : 'Thumbs Down 👎';
  }

  // ── Index only → Pointing ────────────────────────────────────────────────
  if (!thumb && index && !middle && !ring && !pinky) return 'Pointing ☝️';

  // ── Middle only → Middle Finger ──────────────────────────────────────────
  if (!thumb && !index && middle && !ring && !pinky) return 'Middle Finger 🖕';

  // ── Index + Middle → Victory / Peace ────────────────────────────────────
  if (!thumb && index && middle && !ring && !pinky) return 'Peace ✌️';

  // ── Index + Middle + Ring → Three ────────────────────────────────────────
  if (!thumb && index && middle && ring && !pinky) return 'Three 🤟';

  // ── All fingers except thumb → Four ─────────────────────────────────────
  if (!thumb && index && middle && ring && pinky) return 'Four 🖖';

  // ── Index + Pinky → Rock On / Devil Horns ───────────────────────────────
  if (!thumb && index && !middle && !ring && pinky) return 'Rock On 🤘';

  // ── Thumb + Pinky → Call Me ──────────────────────────────────────────────
  if (thumb && !index && !middle && !ring && pinky) return 'Call Me 🤙';

  // ── Thumb + Index + Pinky → ILY ─────────────────────────────────────────
  if (thumb && index && !middle && !ring && pinky) return 'ILY 🤟';

  // ── Thumb + Middle → Snap / Trigger ─────────────────────────────────────
  if (thumb && !index && middle && !ring && !pinky) return 'Snap 🫰';

  // ── Gun: Thumb + Index, rest closed ─────────────────────────────────────
  if (thumb && index && !middle && !ring && !pinky) return 'Gun 🫵';

  // ── Pinch / OK: Thumb + Index tip close ──────────────────────────────────
  const pinchDist = dist(kps[THUMB_TIP], kps[INDEX_TIP]);
  if (pinchDist / handSize < 0.25 && middle && ring && pinky) return 'OK 👌';

  // ── Pinch only (thumb + index close, others closed) ──────────────────────
  if (pinchDist / handSize < 0.25 && !middle && !ring && !pinky) return 'Pinch 🤏';

  // ── Vulcan Salute: index+middle split from ring+pinky ────────────────────
  if (!thumb && index && middle && ring && pinky) {
    const midRingGap = dist(kps[MIDDLE_TIP], kps[RING_TIP]);
    const indexMidGap = dist(kps[INDEX_TIP], kps[MIDDLE_TIP]);
    if (midRingGap > indexMidGap * 1.5) return 'Vulcan 🖖';
  }

  return null;
}
