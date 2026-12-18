import React from 'react';
import {
  Boxes, Smile, Hand, PersonStanding,
  Eye, EyeOff, FlipHorizontal, Camera,
  Download, Image, Trash2, Loader2, CheckCircle2, XCircle, Circle,
} from 'lucide-react';
import { MODEL_CONFIGS, ModelName, AppSettings, LoadingState } from '../types';

interface ControlPanelProps {
  enabledModels: Set<ModelName>;
  onToggleModel: (name: ModelName) => void;
  loadingState: LoadingState;
  settings: AppSettings;
  onSettingsChange: (patch: Partial<AppSettings>) => void;
  onScreenshot: () => void;
  onExportJSON: () => void;
  onExportCSV: () => void;
  onClearLog: () => void;
}

const MODEL_ICONS: Record<ModelName, React.ReactNode> = {
  'coco-ssd': <Boxes className="w-4 h-4" />,
  'blazeface': <Smile className="w-4 h-4" />,
  'hand-pose': <Hand className="w-4 h-4" />,
  'pose-detection': <PersonStanding className="w-4 h-4" />,
};

function StatusIcon({ status }: { status: string }) {
  if (status === 'loading') return <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />;
  if (status === 'ready') return <CheckCircle2 className="w-3.5 h-3.5 text-neon-green" />;
  if (status === 'error') return <XCircle className="w-3.5 h-3.5 text-red-400" />;
  return <Circle className="w-3.5 h-3.5 text-gray-600" />;
}

export default function ControlPanel({
  enabledModels,
  onToggleModel,
  loadingState,
  settings,
  onSettingsChange,
  onScreenshot,
  onExportJSON,
  onExportCSV,
  onClearLog,
}: ControlPanelProps) {
  return (
    <aside className="flex flex-col gap-4 w-full">

      {/* ── ML Models ─────────────────────────────────────── */}
      <Section title="ML Models">
        <div className="flex flex-col gap-2">
          {MODEL_CONFIGS.map((cfg) => {
            const enabled = enabledModels.has(cfg.name);
            const status = loadingState[cfg.name];
            return (
              <button
                key={cfg.name}
                onClick={() => onToggleModel(cfg.name)}
                className={`flex items-center gap-3 p-3 rounded-lg border text-left transition-all
                  ${enabled ? '' : 'border-white/5 bg-white/3 hover:bg-white/5'}`}
                style={enabled ? {
                  borderColor: cfg.accentColor + '80',
                  backgroundColor: cfg.accentColor + '15',
                } : {}}
              >
                <div
                  className="flex items-center justify-center w-8 h-8 rounded-lg flex-shrink-0"
                  style={{ backgroundColor: enabled ? cfg.accentColor + '25' : 'transparent',
                           color: enabled ? cfg.accentColor : '#6b7280' }}
                >
                  {MODEL_ICONS[cfg.name]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-white">{cfg.label}</span>
                    <StatusIcon status={status} />
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5 leading-tight truncate">{cfg.description}</p>
                </div>
                <div className={`w-9 h-5 rounded-full flex-shrink-0 relative transition-colors
                  ${enabled ? 'bg-neon-green/80' : 'bg-gray-700'}`}>
                  <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform
                    ${enabled ? 'translate-x-4' : 'translate-x-0.5'}`} />
                </div>
              </button>
            );
          })}
        </div>
      </Section>

      {/* ── Confidence ────────────────────────────────────── */}
      <Section title="Confidence Threshold">
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={settings.confidenceThreshold}
            onChange={(e) => onSettingsChange({ confidenceThreshold: parseFloat(e.target.value) })}
            className="flex-1 h-1.5 rounded-full appearance-none cursor-pointer accent-neon-green"
          />
          <span className="text-sm font-mono text-neon-green w-10 text-right">
            {(settings.confidenceThreshold * 100).toFixed(0)}%
          </span>
        </div>
        <p className="text-[11px] text-gray-500 mt-1">Only show detections above this score</p>
      </Section>

      {/* ── Performance ───────────────────────────────────── */}
      <Section title="Performance">
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={1}
            max={30}
            step={1}
            value={settings.maxInferenceFps}
            onChange={(e) => onSettingsChange({ maxInferenceFps: parseInt(e.target.value) })}
            className="flex-1 h-1.5 rounded-full appearance-none cursor-pointer accent-neon-green"
          />
          <span className="text-sm font-mono text-neon-green w-14 text-right">
            {settings.maxInferenceFps} fps
          </span>
        </div>
        <p className="text-[11px] text-gray-500 mt-1">Max inference rate — lower = less CPU</p>
      </Section>

      {/* ── Display Options ───────────────────────────────── */}
      <Section title="Display">
        <div className="grid grid-cols-2 gap-1.5">
          <Toggle
            label="Labels"
            checked={settings.showLabels}
            onChange={(v) => onSettingsChange({ showLabels: v })}
            icon={<Eye className="w-3.5 h-3.5" />}
          />
          <Toggle
            label="Confidence"
            checked={settings.showConfidence}
            onChange={(v) => onSettingsChange({ showConfidence: v })}
            icon={<Eye className="w-3.5 h-3.5" />}
          />
          <Toggle
            label="Keypoints"
            checked={settings.showKeypoints}
            onChange={(v) => onSettingsChange({ showKeypoints: v })}
            icon={<Eye className="w-3.5 h-3.5" />}
          />
          <Toggle
            label="Boxes"
            checked={settings.showBoundingBox}
            onChange={(v) => onSettingsChange({ showBoundingBox: v })}
            icon={<EyeOff className="w-3.5 h-3.5" />}
          />
          <Toggle
            label="Mirror"
            checked={settings.mirrorCamera}
            onChange={(v) => onSettingsChange({ mirrorCamera: v })}
            icon={<FlipHorizontal className="w-3.5 h-3.5" />}
          />
          <Toggle
            label="Rear Cam"
            checked={settings.cameraFacing === 'environment'}
            onChange={(v) => onSettingsChange({ cameraFacing: v ? 'environment' : 'user' })}
            icon={<Camera className="w-3.5 h-3.5" />}
          />
        </div>
      </Section>

      {/* ── Export & Actions ──────────────────────────────── */}
      <Section title="Actions">
        <div className="flex flex-col gap-1.5">
          <ActionBtn onClick={onScreenshot} icon={<Image className="w-3.5 h-3.5" />} label="Screenshot PNG" />
          <ActionBtn onClick={onExportJSON} icon={<Download className="w-3.5 h-3.5" />} label="Export JSON" />
          <ActionBtn onClick={onExportCSV} icon={<Download className="w-3.5 h-3.5" />} label="Export CSV" />
          <ActionBtn
            onClick={onClearLog}
            icon={<Trash2 className="w-3.5 h-3.5" />}
            label="Clear Log"
            variant="danger"
          />
        </div>
      </Section>
    </aside>
  );
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-white/3 border border-white/8 p-3">
      <h3 className="text-[11px] uppercase tracking-widest text-gray-500 mb-3 font-semibold">{title}</h3>
      {children}
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
  icon,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  icon: React.ReactNode;
}) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs border transition-all
        ${checked
          ? 'bg-blue-500/15 border-blue-500/30 text-blue-300'
          : 'bg-white/3 border-white/5 text-gray-500 hover:border-white/10'}`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function ActionBtn({
  onClick,
  icon,
  label,
  variant = 'default',
}: {
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  variant?: 'default' | 'danger';
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs border transition-all w-full
        ${variant === 'danger'
          ? 'bg-red-500/10 border-red-500/20 text-red-400 hover:bg-red-500/20'
          : 'bg-white/3 border-white/8 text-gray-300 hover:bg-white/[0.1] hover:text-white'}`}
    >
      {icon}
      {label}
    </button>
  );
}
