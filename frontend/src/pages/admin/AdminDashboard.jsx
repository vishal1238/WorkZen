import { useEffect, useState } from 'react';
import { Building2, Users, ShieldCheck, Plus } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell.jsx';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

export function AdminDashboard() {
  const { showToast } = useToast();
  const [overview, setOverview] = useState(null);
  const [deptName, setDeptName] = useState('');
  const [deptCode, setDeptCode] = useState('');

  const load = () => {
    api
      .get('/admin/overview')
      .then(setOverview)
      .catch((err) => showToast(err.message, 'error'));
  };

  useEffect(() => {
    load();
  }, []);

  const addDepartment = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/departments', { name: deptName, code: deptCode });
      showToast('Department created');
      setDeptName('');
      setDeptCode('');
      load();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Admin & Governance Console
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Organization: {overview?.organization?.name || 'ApexNova Technologies'} · RBAC & Audit Logs
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Departments */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-800/40 lg:col-span-5">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-emerald-500" />
              <h2 className="font-display text-base font-bold">Departments</h2>
            </div>

            <form onSubmit={addDepartment} className="mt-4 flex gap-2">
              <input
                required
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                placeholder="Name"
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                required
                value={deptCode}
                onChange={(e) => setDeptCode(e.target.value)}
                placeholder="Code"
                className="w-20 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs uppercase outline-none dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </form>

            <div className="mt-4 space-y-2">
              {(overview?.departments || []).map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-100 p-3 text-xs dark:border-slate-800"
                >
                  <div>
                    <p className="font-bold text-slate-800 dark:text-slate-100">
                      {d.name} ({d.code})
                    </p>
                    <p className="text-[11px] text-slate-400">{d.description}</p>
                  </div>
                  <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-semibold dark:bg-slate-800">
                    {d._count?.users || 0} users
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Users */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-800/40 lg:col-span-7">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-500" />
              <h2 className="font-display text-base font-bold">Directory & RBAC</h2>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 dark:border-slate-800">
                    <th className="py-2">Name</th>
                    <th className="py-2">Email</th>
                    <th className="py-2">Role</th>
                    <th className="py-2">Department</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(overview?.users || []).map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 font-bold">{u.fullName}</td>
                      <td className="py-2.5 text-slate-500">{u.email}</td>
                      <td className="py-2.5">
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                          {u.role}
                        </span>
                      </td>
                      <td className="py-2.5 text-slate-500">{u.department?.name || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Audit Logs */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            <h2 className="font-display text-base font-bold">Security & AI Audit Logs</h2>
          </div>
          <div className="mt-4 space-y-2">
            {(overview?.auditLogs || []).slice(0, 10).map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3.5 py-2.5 text-xs dark:border-slate-800"
              >
                <div>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{log.action}</span>
                  <span className="ml-2 text-slate-500">
                    by {log.user?.fullName || 'System'} ({log.resource})
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
