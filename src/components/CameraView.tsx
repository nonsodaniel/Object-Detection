import React, { RefObject } from 'react';
import Webcam from 'react-webcam';
import { Camera, CameraOff } from 'lucide-react';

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
  return (
    <div className="relative flex flex-col items-center gap-3">
      {/* Camera toggle */}
      <button
        onClick={onToggleCamera}
        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all
          ${cameraActive
            ? 'bg-red-500/20 border border-red-500/40 text-red-400 hover:bg-red-500/30'
            : 'bg-neon-green/20 border border-neon-green/40 text-neon-green hover:bg-neon-green/30'}`}
      >
        {cameraActive ? (
          <><CameraOff className="w-4 h-4" /> Stop Camera</>
        ) : (
          <><Camera className="w-4 h-4" /> Start Camera</>
        )}
      </button>

      {/* Video + canvas container */}
      <div
        className="relative rounded-xl overflow-hidden border border-white/10 shadow-2xl
                   bg-gray-900"
        style={{ width: 640, maxWidth: '100%', aspectRatio: '4/3' }}
      >
        {cameraActive ? (
          <>
            <Webcam
              ref={webcamRef}
              muted
              mirrored={mirrored}
              videoConstraints={{
                width: 640,
                height: 480,
                facingMode,
              }}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
              }}
            />
            <canvas
              ref={canvasRef}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                zIndex: 10,
              }}
            />
            {/* Live indicator */}
            <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1
                            bg-black/60 rounded-full z-20">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse-fast" />
              <span className="text-[11px] text-white font-medium tracking-wider">LIVE</span>
            </div>
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-gray-600">
            <Camera className="w-12 h-12 opacity-30" />
            <p className="text-sm">Camera is off</p>
          </div>
        )}
      </div>
    </div>
  );
}
