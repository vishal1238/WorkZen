import { useEffect, useState } from 'react';
import { RefreshCw, Radar } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell.jsx';
import { IssueRadarViz } from '../../components/ai/IssueRadarViz.jsx';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

export function IssueRadarPage() {
  const { showToast } = useToast();
  const [clusters, setClusters] = useState([]);
  const [selected, setSelected] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);

  const loadRadar = async () => {
    try {
      const res = await api.get('/ai/radar');
      setClusters(res.clusters || []);
      if (res.clusters?.length > 0) setSelected(res.clusters[0]);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadRadar();
  }, []);

  const runLiveScan = async () => {
    setAnalyzing(true);
    try {
      const res = await api.post('/ai/radar/analyze', {});
      setClusters(res.clusters || []);
      showToast(
        `AI Radar scan complete (${res.provider}${res.isDemoFallback ? ' · Demo Fallback' : ''})`
      );
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Radar className="h-5 w-5 text-emerald-500" />
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                WorkZen AI Issue Radar
              </h1>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Detect emerging complaint clusters, diagnose root causes, and prevent recurring HR friction.
            </p>
          </div>
          <button
            onClick={runLiveScan}
            disabled={analyzing}
            className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-navy-800 disabled:opacity-60 dark:bg-emerald-600"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${analyzing ? 'animate-spin' : ''}`} />
            {analyzing ? 'Scanning Signals...' : 'Run Live AI Radar Scan'}
          </button>
        </div>

        <IssueRadarViz
          clusters={clusters}
          selectedCluster={selected}
          onSelectCluster={setSelected}
        />
      </div>
    </AppShell>
  );
}
