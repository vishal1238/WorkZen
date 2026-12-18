import { motion } from 'framer-motion';
import { AlertTriangle, ShieldAlert, Sparkles, TrendingUp, CheckCircle } from 'lucide-react';

const SEVERITY_COLORS = {
  CRITICAL: 'bg-rose-500 ring-rose-500/30 text-rose-500',
  HIGH: 'bg-amber-500 ring-amber-500/30 text-amber-500',
  MEDIUM: 'bg-emerald-500 ring-emerald-500/30 text-emerald-500',
  LOW: 'bg-sky-500 ring-sky-500/30 text-sky-500',
};

export function IssueRadarViz({ clusters = [], selectedCluster, onSelectCluster }) {
  // Position nodes radially around radar center
  const positions = [
    { x: '30%', y: '34%' },
    { x: '68%', y: '38%' },
    { x: '48%', y: '70%' },
    { x: '24%', y: '66%' },
    { x: '74%', y: '68%' },
  ];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Interactive Radar Canvas */}
      <div className="relative flex min-h-[380px] items-center justify-center overflow-hidden rounded-3xl border border-slate-800 bg-[#0B1220] p-6 text-white lg:col-span-7">
        {/* Concentric Radar Rings */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-40 w-40 rounded-full border border-emerald-500/20" />
          <div className="absolute h-72 w-72 rounded-full border border-emerald-500/15" />
          <div className="absolute h-[420px] w-[420px] rounded-full border border-emerald-500/10" />
          <div className="absolute h-full w-px bg-emerald-500/10" />
          <div className="absolute h-px w-full bg-emerald-500/10" />
        </div>

        {/* Radar Sweep */}
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 10, ease: 'linear' }}
          className="pointer-events-none absolute h-80 w-80 rounded-full"
          style={{
            background:
              'conic-gradient(from 0deg, rgba(16,185,129,0.22) 0deg, rgba(16,185,129,0) 65deg)',
          }}
        />

        {/* Center Core */}
        <div className="z-10 flex h-14 w-14 flex-col items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-500/20 backdrop-blur">
          <Sparkles className="h-5 w-5 text-emerald-400" />
        </div>

        {/* Cluster Nodes */}
        {clusters.map((cluster, idx) => {
          const pos = positions[idx % positions.length];
          const isSelected = selectedCluster?.id === cluster.id;
          const colorCls = SEVERITY_COLORS[cluster.severity] || SEVERITY_COLORS.MEDIUM;
          const dotColor = colorCls.split(' ')[0];

          return (
            <motion.button
              key={cluster.id}
              onClick={() => onSelectCluster(cluster)}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: isSelected ? 1.1 : 1, opacity: 1 }}
              whileHover={{ scale: 1.12 }}
              style={{ left: pos.x, top: pos.y }}
              className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-2xl border px-3 py-2 text-left backdrop-blur-md transition ${
                isSelected
                  ? 'border-emerald-400 bg-slate-900/95 shadow-lg shadow-emerald-500/25'
                  : 'border-white/15 bg-slate-900/80 hover:border-emerald-400/50'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${dotColor} animate-pulse`} />
                <span className="text-xs font-bold text-white">{cluster.category}</span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                  +{cluster.trendDelta}%
                </span>
              </div>
              <p className="mt-0.5 max-w-[160px] truncate text-[11px] text-slate-300">
                {cluster.title}
              </p>
            </motion.button>
          );
        })}

        <div className="absolute bottom-4 left-5 flex items-center gap-2 text-xs text-slate-400">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
          Live WorkZen Organizational Signal Radar
        </div>
      </div>

      {/* Selected Cluster Intelligence Panel */}
      <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-800/60 lg:col-span-5">
        {selectedCluster ? (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                  <ShieldAlert className="h-3 w-3" />
                  {selectedCluster.severity} PRIORITY CLUSTER
                </span>
                <h3 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                  {selectedCluster.title}
                </h3>
              </div>
              <div className="flex items-center gap-1 rounded-xl bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                <TrendingUp className="h-3.5 w-3.5" />+{selectedCluster.trendDelta}%
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-900/70">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                AI Root-Cause Hypothesis
              </p>
              <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {selectedCluster.rootCause}
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900 dark:bg-emerald-950/30">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                <CheckCircle className="h-3.5 w-3.5" />
                Recommended Preventive Action
              </p>
              <p className="mt-1 text-sm leading-relaxed text-emerald-950 dark:text-emerald-100">
                {selectedCluster.preventiveAction}
              </p>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Supporting Evidence ({selectedCluster.tickets?.length || selectedCluster.ticketCount} Tickets)
              </p>
              <div className="space-y-1.5">
                {(selectedCluster.tickets || []).map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-xs dark:border-slate-700"
                  >
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {t.ticketNumber} · {t.title}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                      {t.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-center text-slate-400">
            <AlertTriangle className="mb-2 h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium">Select a cluster node on the radar to inspect root causes.</p>
          </div>
        )}
      </div>
    </div>
  );
}
