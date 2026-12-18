import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Clock, CopyCheck, AlertTriangle, HelpCircle, TrendingUp } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell.jsx';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

export function ImpactDashboardPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);

  useEffect(() => {
    api
      .get('/ai/impact')
      .then(setData)
      .catch((err) => showToast(err.message, 'error'));
  }, []);

  const metrics = data?.metrics || {};

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Impact Dashboard & Proactive Alerts
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Measure HR hours saved, duplicate requests avoided, and policy knowledge gaps.
          </p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: 'HR Hours Saved',
              value: `${metrics.hoursSaved ?? '—'} hrs`,
              icon: Clock,
              accent: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50',
            },
            {
              label: 'Duplicates Avoided',
              value: metrics.duplicatesAvoided ?? '—',
              icon: CopyCheck,
              accent: 'text-sky-600 bg-sky-50 dark:bg-sky-950/50',
            },
            {
              label: 'Active Issue Clusters',
              value: metrics.activeClusters ?? '—',
              icon: TrendingUp,
              accent: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50',
            },
            {
              label: 'Open Knowledge Gaps',
              value: metrics.openKnowledgeGaps ?? '—',
              icon: HelpCircle,
              accent: 'text-rose-600 bg-rose-50 dark:bg-rose-950/50',
            },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-800/40"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">{kpi.label}</span>
                  <span className={`rounded-xl p-2 ${kpi.accent}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-3 font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {kpi.value}
                </p>
              </div>
            );
          })}
        </div>

        {/* Chart + Proactive Alerts */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-800/40 lg:col-span-7">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Requests by Category
            </h2>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.categoryBreakdown || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#10B981" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-800/40 lg:col-span-5">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Proactive Anomaly Alerts
            </h2>
            <div className="mt-4 space-y-3">
              {(data?.proactiveAlerts || []).map((a) => (
                <div
                  key={a.id}
                  className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs dark:border-amber-900 dark:bg-amber-950/30"
                >
                  <div className="flex items-center justify-between font-bold text-amber-800 dark:text-amber-300">
                    <span className="inline-flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {a.title}
                    </span>
                    <span>+{a.trendDelta}%</span>
                  </div>
                  <p className="mt-1 text-amber-900 dark:text-amber-100">{a.message}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Smart Knowledge Gap Detection */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-800/40">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Smart Knowledge Gap Detection
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Frequently asked employee questions with low HR policy coverage.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 dark:border-slate-800">
                  <th className="py-2.5 font-semibold">Topic</th>
                  <th className="py-2.5 font-semibold">Sample Question</th>
                  <th className="py-2.5 font-semibold">Asks</th>
                  <th className="py-2.5 font-semibold">Confidence</th>
                  <th className="py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(data?.knowledgeGaps || []).map((g) => (
                  <tr key={g.id}>
                    <td className="py-3 font-bold text-slate-800 dark:text-slate-100">{g.topic}</td>
                    <td className="py-3 text-slate-500">{g.sampleQuestion}</td>
                    <td className="py-3 font-semibold">{g.askCount}</td>
                    <td className="py-3 text-rose-600 font-semibold">
                      {Math.round(g.avgConfidence * 100)}%
                    </td>
                    <td className="py-3">
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold dark:bg-slate-800">
                        {g.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
