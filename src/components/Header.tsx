import React from 'react';
import { Cpu, Moon, Sun, Github } from 'lucide-react';

interface HeaderProps {
  fps: number;
  darkMode: boolean;
  onToggleDark: () => void;
  activeModels: number;
  totalDetections: number;
}

export default function Header({ fps, darkMode, onToggleDark, activeModels, totalDetections }: HeaderProps) {
  const fpsColor = fps >= 24 ? 'text-neon-green' : fps >= 10 ? 'text-yellow-400' : 'text-red-400';

  return (
    <header className="sticky top-0 z-50 flex items-center justify-between px-4 py-3
                        bg-gray-900/90 dark:bg-surface-900/90 backdrop-blur-md
                        border-b border-white/5 shadow-lg">
      {/* Brand */}
      <div className="flex items-center gap-3">
        <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-neon-green/10 border border-neon-green/30">
          <Cpu className="w-5 h-5 text-neon-green" />
        </div>
        <div>
          <h1 className="text-sm font-bold text-white leading-none">Object Detection Lab</h1>
          <p className="text-xs text-gray-400 mt-0.5">TensorFlow.js · React 18 · v2.0</p>
        </div>
      </div>

      {/* Stats bar */}
      <div className="hidden sm:flex items-center gap-5">
        <Stat label="FPS" value={fps.toString()} valueClass={fpsColor} />
        <div className="w-px h-6 bg-white/10" />
        <Stat label="Models" value={activeModels.toString()} valueClass="text-blue-400" />
        <div className="w-px h-6 bg-white/10" />
        <Stat label="Detections" value={totalDetections.toString()} valueClass="text-purple-400" />
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2">
        <a
          href="https://github.com/nonsodaniel/Object-Detection"
          target="_blank"
          rel="noopener noreferrer"
          className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
          title="View source"
        >
          <Github className="w-4 h-4" />
        </a>
        <button
          onClick={onToggleDark}
          className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors"
          title="Toggle theme"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}

function Stat({ label, value, valueClass }: { label: string; value: string; valueClass: string }) {
  return (
    <div className="text-center">
      <div className={`text-sm font-mono font-bold ${valueClass}`}>{value}</div>
      <div className="text-[10px] text-gray-500 uppercase tracking-wider">{label}</div>
    </div>
  );
}
