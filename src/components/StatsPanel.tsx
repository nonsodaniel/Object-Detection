import React from 'react';
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Activity, Target, Hash, Gauge, PersonStanding, Hand } from 'lucide-react';
import { DetectionStats } from '../types';

interface StatsPanelProps {
  stats: DetectionStats;
  currentGestures: string[];
  currentActions: string[];
  poseEnabled: boolean;
}

const CHART_COLORS = [
  '#00ff88', '#ff6b6b', '#4ecdc4', '#ffe66d', '#54a0ff',
  '#ff9ff3', '#a855f7', '#ff9f43', '#0abde3', '#6ab04c',
];

export default function StatsPanel({ stats, currentGestures, currentActions, poseEnabled }: StatsPanelProps) {
  const chartData = Object.entries(stats.classCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, count]) => ({ name: name.length > 8 ? name.slice(0, 8) : name, count }));

  const avgPct = (stats.avgConfidence * 100).toFixed(1);

  return (
    <aside className="flex flex-col gap-4 w-full">

      {/* ── Key Metrics ──────────────────────────────────── */}
      <div className="rounded-xl bg-white/3 border border-white/8 p-3">
        <h3 className="text-[11px] uppercase tracking-widest text-gray-500 mb-3 font-semibold">Metrics</h3>
        <div className="grid grid-cols-2 gap-2">
          <Metric icon={<Activity className="w-4 h-4" />} label="FPS" value={stats.fps.toString()} color="text-neon-green" />
          <Metric icon={<Target className="w-4 h-4" />} label="Objects" value={stats.totalDetections.toString()} color="text-blue-400" />
          <Metric icon={<Hash className="w-4 h-4" />} label="Frames" value={stats.frameCount.toLocaleString()} color="text-purple-400" />
          <Metric icon={<Gauge className="w-4 h-4" />} label="Avg Conf" value={`${avgPct}%`} color="text-yellow-400" />
        </div>
      </div>

      {/* ── RSI / Posture ─────────────────────────────────── */}
      {(stats.postureScore !== undefined || stats.wristRisk !== undefined) && (
        <div className="rounded-xl bg-white/3 border border-white/8 p-3">
          <h3 className="text-[11px] uppercase tracking-widest text-gray-500 mb-3 font-semibold">RSI &amp; Posture</h3>
          <div className="flex flex-col gap-2">

            {stats.postureScore !== undefined && (
              <div className="flex items-center gap-2">
                <PersonStanding className={`w-4 h-4 flex-shrink-0 ${
                  stats.postureScore >= 75 ? 'text-neon-green' :
                  stats.postureScore >= 50 ? 'text-yellow-400' : 'text-red-400'}`} />
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-gray-300">Posture</span>
                    <span className={`text-xs font-mono font-bold ${
                      stats.postureScore >= 75 ? 'text-neon-green' :
                      stats.postureScore >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
                      {stats.postureScore}/100
                    </span>
                  </div>
                  <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${stats.postureScore}%`,
                        backgroundColor: stats.postureScore >= 75 ? '#00ff88' :
                                         stats.postureScore >= 50 ? '#fbbf24' : '#f87171',
                      }}
                    />
                  </div>
                  {stats.postureIssues && stats.postureIssues.length > 0 && (
                    <p className="text-[10px] text-orange-400 mt-1">
                      {stats.postureIssues.join(' · ')}
                    </p>
                  )}
                </div>
              </div>
            )}

            {stats.wristRisk !== undefined && (
              <div className="flex items-center gap-2">
                <Hand className={`w-4 h-4 flex-shrink-0 ${
                  stats.wristRisk === 'low'    ? 'text-neon-green' :
                  stats.wristRisk === 'medium' ? 'text-yellow-400' : 'text-red-400'}`} />
                <div className="flex-1 flex items-center justify-between">
                  <span className="text-xs text-gray-300">Wrist risk</span>
                  <span className={`text-xs font-mono font-semibold capitalize ${
                    stats.wristRisk === 'low'    ? 'text-neon-green' :
                    stats.wristRisk === 'medium' ? 'text-yellow-400' : 'text-red-400'}`}>
                    {stats.wristRisk}
                  </span>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {/* ── Actions ──────────────────────────────────────── */}
      {!poseEnabled ? (
        <div className="rounded-xl bg-white/3 border border-white/8 p-3">
          <h3 className="text-[11px] uppercase tracking-widest text-gray-500 mb-1 font-semibold">Actions</h3>
          <p className="text-[11px] text-gray-600">Enable <span className="text-yellow-400">MoveNet</span> to detect waving, clapping, nodding and more.</p>
        </div>
      ) : currentActions.length > 0 ? (
        <div className="rounded-xl bg-purple-500/5 border border-purple-500/20 p-3 animate-fade-in">
          <h3 className="text-[11px] uppercase tracking-widest text-purple-400/70 mb-2 font-semibold">Actions</h3>
          <div className="flex flex-wrap gap-2">
            {currentActions.map((a, i) => (
              <span
                key={i}
                className="px-3 py-1.5 rounded-full text-sm font-medium bg-purple-500/15 border border-purple-500/30 text-purple-300"
              >
                {a}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-white/3 border border-white/8 p-3">
          <h3 className="text-[11px] uppercase tracking-widest text-gray-500 mb-1 font-semibold">Actions</h3>
          <p className="text-[11px] text-gray-600">No actions detected — try waving, clapping or nodding.</p>
        </div>
      )}

      {/* ── Gesture Recognition ──────────────────────────── */}
      {currentGestures.length > 0 && (
        <div className="rounded-xl bg-neon-blue/5 border border-neon-blue/20 p-3 animate-fade-in">
          <h3 className="text-[11px] uppercase tracking-widest text-neon-blue/70 mb-2 font-semibold">Gesture</h3>
          <div className="flex flex-wrap gap-2">
            {currentGestures.map((g, i) => (
              <span
                key={i}
                className="px-3 py-1.5 rounded-full text-sm font-medium bg-neon-blue/15 border border-neon-blue/30 text-cyan-300"
              >
                {g}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Class Distribution Chart ─────────────────────── */}
      {chartData.length > 0 && (
        <div className="rounded-xl bg-white/3 border border-white/8 p-3">
          <h3 className="text-[11px] uppercase tracking-widest text-gray-500 mb-3 font-semibold">
            Class Distribution
          </h3>
          <ResponsiveContainer width="100%" height={120}>
            <BarChart data={chartData} margin={{ top: 0, right: 0, bottom: 0, left: -10 }}>
              <XAxis
                dataKey="name"
                tick={{ fill: '#6b7280', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  background: '#1f2937',
                  border: '1px solid #374151',
                  borderRadius: 8,
                  fontSize: 12,
                  color: '#fff',
                }}
                cursor={{ fill: 'rgba(255,255,255,0.05)' }}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {chartData.map((_, i) => (
                  <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* ── Class Counts List ─────────────────────────────── */}
      {chartData.length > 0 && (
        <div className="rounded-xl bg-white/3 border border-white/8 p-3">
          <h3 className="text-[11px] uppercase tracking-widest text-gray-500 mb-3 font-semibold">Counts</h3>
          <div className="flex flex-col gap-1.5">
            {chartData.map(({ name, count }, i) => {
              const max = chartData[0]?.count ?? 1;
              const pct = (count / max) * 100;
              return (
                <div key={name} className="flex items-center gap-2">
                  <span className="text-xs text-gray-300 w-16 truncate capitalize">{name}</span>
                  <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                    />
                  </div>
                  <span className="text-xs font-mono text-gray-400 w-6 text-right">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}

function Metric({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="bg-white/3 rounded-lg p-2.5 flex items-center gap-2">
      <div className={`${color} opacity-70`}>{icon}</div>
      <div>
        <div className={`text-sm font-mono font-bold ${color}`}>{value}</div>
        <div className="text-[10px] text-gray-500">{label}</div>
      </div>
    </div>
  );
}
