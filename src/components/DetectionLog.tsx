import React, { useRef, useEffect } from 'react';
import { ScrollText, Boxes, Smile, Hand, PersonStanding } from 'lucide-react';
import { DetectionResult, ModelName } from '../types';

interface DetectionLogProps {
  log: DetectionResult[];
  maxEntries: number;
}

const MODEL_ICONS: Record<ModelName, React.ReactNode> = {
  'coco-ssd': <Boxes className="w-3 h-3" />,
  'blazeface': <Smile className="w-3 h-3" />,
  'hand-pose': <Hand className="w-3 h-3" />,
  'pose-detection': <PersonStanding className="w-3 h-3" />,
};

const MODEL_COLORS: Record<ModelName, string> = {
  'coco-ssd': '#00ff88',
  'blazeface': '#ff6b6b',
  'hand-pose': '#4ecdc4',
  'pose-detection': '#ffe66d',
};

export default function DetectionLog({ log, maxEntries }: DetectionLogProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [log.length]);

  if (log.length === 0) {
    return (
      <div className="rounded-xl bg-white/3 border border-white/8 p-3">
        <h3 className="text-[11px] uppercase tracking-widest text-gray-500 mb-2 font-semibold flex items-center gap-2">
          <ScrollText className="w-3.5 h-3.5" /> Detection Log
        </h3>
        <p className="text-xs text-gray-600 py-4 text-center">No detections yet</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white/3 border border-white/8 p-3">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-[11px] uppercase tracking-widest text-gray-500 font-semibold flex items-center gap-2">
          <ScrollText className="w-3.5 h-3.5" /> Detection Log
        </h3>
        <span className="text-[10px] text-gray-600 font-mono">{log.length}/{maxEntries}</span>
      </div>
      <div className="flex flex-col gap-1 max-h-56 overflow-y-auto pr-1 scrollbar-thin">
        {log.map((d) => {
          const color = MODEL_COLORS[d.model];
          return (
            <div
              key={d.id}
              className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-white/3 hover:bg-white/5
                         border border-white/5 transition-colors animate-slide-in"
            >
              <div
                className="flex items-center justify-center w-5 h-5 rounded flex-shrink-0"
                style={{ color, backgroundColor: color + '20' }}
              >
                {MODEL_ICONS[d.model]}
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-xs text-gray-200 font-medium capitalize truncate block">{d.label}</span>
                {d.gesture && (
                  <span className="text-[10px] text-cyan-400">{d.gesture}</span>
                )}
              </div>
              <div className="flex flex-col items-end flex-shrink-0">
                <span className="text-[11px] font-mono" style={{ color }}>
                  {(d.confidence * 100).toFixed(0)}%
                </span>
                <span className="text-[9px] text-gray-600">
                  {new Date(d.timestamp).toLocaleTimeString('en', { hour12: false })}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
