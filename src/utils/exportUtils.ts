import { DetectionResult } from '../types';

export function exportAsJSON(detections: DetectionResult[], filename = 'detections') {
  const payload = {
    exportedAt: new Date().toISOString(),
    totalDetections: detections.length,
    detections,
  };
  downloadBlob(
    new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
    `${filename}.json`
  );
}

export function exportAsCSV(detections: DetectionResult[], filename = 'detections') {
  const headers = ['timestamp', 'model', 'label', 'confidence', 'bbox_x', 'bbox_y', 'bbox_w', 'bbox_h', 'gesture'];
  const rows = detections.map((d) => [
    new Date(d.timestamp).toISOString(),
    d.model,
    d.label,
    d.confidence.toFixed(4),
    d.bbox?.[0]?.toFixed(1) ?? '',
    d.bbox?.[1]?.toFixed(1) ?? '',
    d.bbox?.[2]?.toFixed(1) ?? '',
    d.bbox?.[3]?.toFixed(1) ?? '',
    d.gesture ?? '',
  ]);
  const csv = [headers, ...rows].map((r) => r.join(',')).join('\n');
  downloadBlob(new Blob([csv], { type: 'text/csv' }), `${filename}.csv`);
}

export function captureScreenshot(
  videoEl: HTMLVideoElement,
  canvasEl: HTMLCanvasElement,
  filename = `detection-${Date.now()}`
) {
  const offscreen = document.createElement('canvas');
  offscreen.width = videoEl.videoWidth;
  offscreen.height = videoEl.videoHeight;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(videoEl, 0, 0);
  ctx.drawImage(canvasEl, 0, 0);
  offscreen.toBlob((blob) => {
    if (blob) downloadBlob(blob, `${filename}.png`);
  }, 'image/png');
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
