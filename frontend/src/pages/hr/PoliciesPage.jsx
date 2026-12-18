import { useEffect, useState } from 'react';
import { FileText, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell.jsx';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

export function PoliciesPage() {
  const { showToast } = useToast();
  const [policies, setPolicies] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Remote Work');
  const [content, setContent] = useState('');

  const load = () => {
    api
      .get('/policies')
      .then((res) => setPolicies(res.policies || []))
      .catch((err) => showToast(err.message, 'error'));
  };

  useEffect(() => {
    load();
  }, []);

  const createPolicy = async (e) => {
    e.preventDefault();
    try {
      await api.post('/policies', { title, category, content, version: '1.0' });
      showToast('Policy indexed & chunked for RAG!');
      setTitle('');
      setContent('');
      setShowAdd(false);
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const remove = async (id) => {
    try {
      await api.del(`/policies/${id}`);
      showToast('Policy deleted');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              HR Policy Knowledge Base
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Uploaded policies are automatically chunked & embedded for RAG Policy Assistant.
            </p>
          </div>
          <button
            onClick={() => setShowAdd((s) => !s)}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
          >
            <Plus className="h-4 w-4" />
            Upload Policy
          </button>
        </div>

        {showAdd && (
          <form
            onSubmit={createPolicy}
            className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-800/40"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Policy Title (e.g., AI Tooling Reimbursement Policy)"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Category"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <textarea
              required
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Section 1: ... Section 2: ..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900"
            />
            <button
              type="submit"
              className="rounded-xl bg-navy-900 px-5 py-2 text-xs font-bold text-white dark:bg-emerald-600"
            >
              Save & Embed Policy
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {policies.map((p) => (
            <div
              key={p.id}
              className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-800/40"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-emerald-500" />
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      {p.category} · v{p.version}
                    </span>
                  </div>
                  <button
                    onClick={() => remove(p.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
                  {p.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{p.summary}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-400 dark:border-slate-800">
                <span>{p._count?.chunks || 0} vector chunks</span>
                <span>By {p.uploadedBy || 'Admin'}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
