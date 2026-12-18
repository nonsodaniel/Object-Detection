import React, { RefObject, useState, useMemo, useEffect, useRef } from 'react';
import Webcam from 'react-webcam';
import { Camera, CameraOff, AlertTriangle, RefreshCw } from 'lucide-react';

interface CameraViewProps {
  webcamRef: RefObject<Webcam>;
  canvasRef: RefObject<HTMLCanvasElement>;
  cameraActive: boolean;
  mirrored: boolean;
  facingMode: 'user' | 'environment';
  onToggleCamera: () => void;
}

export default function CameraView({
  webcamRef,
  canvasRef,
  cameraActive,
  mirrored,
  facingMode,
  onToggleCamera,
}: CameraViewProps) {
  const [error, setError] = useState<string | null>(null);
  const [streamReady, setStreamReady] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  // Track previous cameraActive to detect transitions
  const prevActiveRef = useRef(cameraActive);

  useEffect(() => {
    const wasActive = prevActiveRef.current;
    prevActiveRef.current = cameraActive;

    if (!cameraActive) {
      // Actually stop the camera hardware by killing the stream tracks
      const videoEl = webcamRef.current?.video;
      const stream  = videoEl?.srcObject as MediaStream | null;
      stream?.getTracks().forEach(t => t.stop());
      setStreamReady(false);
      setError(null);
    } else if (!wasActive) {
      // Turned on after being off — remount Webcam to get a fresh getUserMedia stream
      setRetryKey(k => k + 1);
    }
  }, [cameraActive, webcamRef]);

  // Cap at 640×480 — plenty for ML, far less CPU/memory than native resolution
  const videoConstraints = useMemo<MediaTrackConstraints>(() => {
    const base: MediaTrackConstraints = {
      width:  { ideal: 640 },
      height: { ideal: 480 },
    };
    if (facingMode === 'environment') return { ...base, facingMode: 'environment' };
    return base;
  }, [facingMode]);

  const handleUserMedia = () => {
    setError(null);
    setStreamReady(true);
  };

  const handleUserMediaError = (err: string | DOMException) => {
    setStreamReady(false);
    const name = err instanceof DOMException ? err.name : '';
    const msg  = err instanceof DOMException ? err.message : String(err);

    if (name === 'NotAllowedError' || msg.includes('Permission')) {
      setError('Camera permission denied. Allow access in browser settings and reload.');
    } else if (name === 'NotReadableError' || msg.includes('Timeout') || msg.includes('hardware')) {
      setError('Camera hardware timed out. Close other apps using the camera, then retry.');
    } else if (name === 'NotFoundError') {
      setError('No camera found on this device.');
    } else {
      setError(`Camera error: ${msg}`);
    }
  };

  const retry = () => {
    setError(null);
    setStreamReady(false);
    setRetryKey(k => k + 1);
  };

  return (
    <div className="relative flex flex-col items-center gap-3">
      {/* Toggle button */}
      <button
        onClick={onToggleCamera}
        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all
          ${cameraActive
            ? 'bg-red-500/20 border border-red-500/40 text-red-400 hover:bg-red-500/30'
            : 'bg-neon-green/20 border border-neon-green/40 text-neon-green hover:bg-neon-green/30'}`}
      >
        {cameraActive
          ? <><CameraOff className="w-4 h-4" /> Stop Camera</>
          : <><Camera className="w-4 h-4" /> Start Camera</>}
      </button>

      {/* Error banner */}
      {error && (
        <div className="flex items-start gap-2 w-full max-w-[640px] px-3 py-2 rounded-lg
                        bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span className="flex-1">{error}</span>
          <button
            onClick={retry}
            className="flex items-center gap-1 px-2 py-1 rounded bg-red-500/20 hover:bg-red-500/30
                       text-red-300 transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3 h-3" /> Retry
          </button>
        </div>
      )}

      {/* Camera container */}
      <div
        className="relative rounded-xl overflow-hidden border border-white/10 shadow-2xl bg-gray-900"
        style={{ width: 640, maxWidth: '100%', aspectRatio: '4/3' }}
      >
        {/* Webcam — only mounted while camera is active; unmounts cleanly on stop */}
        {cameraActive && (
          <Webcam
            key={retryKey}
            ref={webcamRef}
            muted
            mirrored={mirrored}
            onUserMedia={handleUserMedia}
            onUserMediaError={handleUserMediaError}
            videoConstraints={videoConstraints}
            style={{
              position: 'absolute',
              top: 0, left: 0,
              width: '100%', height: '100%',
              objectFit: 'cover',
            }}
          />
        )}

        <canvas
          ref={canvasRef}
          style={{
            position: 'absolute',
            top: 0, left: 0,
            width: '100%', height: '100%',
            zIndex: 10,
            display: cameraActive ? 'block' : 'none',
          }}
        />

        {/* Offline overlay */}
        {!cameraActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-gray-600 z-20">
            <Camera className="w-12 h-12 opacity-30" />
            <p className="text-sm">Camera is off</p>
          </div>
        )}

        {/* Initialising spinner */}
        {cameraActive && !streamReady && !error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-gray-500 z-20">
            <div className="w-8 h-8 border-2 border-neon-green/30 border-t-neon-green rounded-full animate-spin" />
            <p className="text-xs">Starting camera…</p>
          </div>
        )}

        {/* LIVE badge */}
        {cameraActive && streamReady && (
          <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1
                          bg-black/60 rounded-full z-20 pointer-events-none">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse-fast" />
            <span className="text-[11px] text-white font-medium tracking-wider">LIVE</span>
          </div>
        )}
      </div>
    </div>
  );
}
