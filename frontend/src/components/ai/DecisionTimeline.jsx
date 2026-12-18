import { CheckCircle2, Cpu, Clock, BookOpen } from 'lucide-react';

export function DecisionTimeline({ executions = [] }) {
  if (!executions.length) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-400 dark:border-slate-700">
        No AI workflow steps recorded yet.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {executions.map((step, idx) => (
        <div key={step.id || idx} className="relative flex gap-3 pl-1">
          {idx < executions.length - 1 && (
            <span className="absolute left-[13px] top-7 h-[calc(100%-8px)] w-px bg-slate-200 dark:bg-slate-700" />
          )}
          <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-4 ring-white dark:bg-emerald-950 dark:text-emerald-400 dark:ring-slate-900">
            <CheckCircle2 className="h-3.5 w-3.5" />
          </div>
          <div className="flex-1 rounded-xl border border-slate-100 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {step.stepName}
              </span>
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1 rounded-md bg-white px-1.5 py-0.5 font-medium text-slate-600 shadow-sm dark:bg-slate-900 dark:text-slate-300">
                  <Cpu className="h-3 w-3 text-emerald-500" />
                  {step.provider} · {step.model}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {step.latencyMs}ms
                </span>
              </div>
            </div>
            {step.inputSummary && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{step.inputSummary}</p>
            )}
            {Array.isArray(step.citations) && step.citations.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {step.citations.map((c, cIdx) => (
                  <span
                    key={cIdx}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  >
                    <BookOpen className="h-3 w-3" />
                    {c.policy}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
