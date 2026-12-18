import { useEffect, useMemo, useState } from 'react';
import { Plus, Sparkles, Clock, CheckCircle2, Send } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell.jsx';
import { NewTicketModal } from '../../components/tickets/NewTicketModal.jsx';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

export function EmployeeDashboard() {
  const { showToast } = useToast();
  const [tickets, setTickets] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [messageText, setMessageText] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const loadTickets = async () => {
    try {
      const res = await api.get('/tickets');
      setTickets(res.tickets || []);
      if (!selectedId && res.tickets?.length > 0) setSelectedId(res.tickets[0].id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const loadDetail = async (id) => {
    if (!id) return;
    try {
      const res = await api.get(`/tickets/${id}`);
      setDetail(res.ticket);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  useEffect(() => {
    if (selectedId) loadDetail(selectedId);
  }, [selectedId]);

  const filtered = useMemo(() => {
    const q = globalSearch.toLowerCase();
    return tickets.filter(
      (t) =>
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.ticketNumber.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
    );
  }, [tickets, globalSearch]);

  const sendMessage = async () => {
    if (!detail || !messageText.trim()) return;
    try {
      await api.post(`/tickets/${detail.id}/messages`, { content: messageText });
      setMessageText('');
      loadDetail(detail.id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <AppShell
      globalSearch={globalSearch}
      setGlobalSearch={setGlobalSearch}
      onNewRequest={() => setModalOpen(true)}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            My HR Requests
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Track status, message People Operations, and get instant AI policy answers.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-500"
        >
          <Plus className="h-4 w-4" />
          New Request
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-2 rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-800/40 lg:col-span-4">
          {filtered.map((t) => (
            <button
              key={t.id}
              onClick={() => setSelectedId(t.id)}
              className={`w-full rounded-2xl border p-3.5 text-left transition ${
                selectedId === t.id
                  ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20'
                  : 'border-slate-100 hover:border-slate-300 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                <span>{t.ticketNumber}</span>
                <span className="text-emerald-600">{t.status.replace('_', ' ')}</span>
              </div>
              <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white">{t.title}</p>
              <p className="mt-1 text-[11px] text-slate-500">{t.category}</p>
            </button>
          ))}
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-800/40 lg:col-span-8">
          {!detail ? (
            <p className="py-20 text-center text-sm text-slate-400">Select a request to view details.</p>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div>
                  <span className="text-xs font-bold text-emerald-600">
                    {detail.ticketNumber} · {detail.category}
                  </span>
                  <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                    {detail.title}
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {detail.status === 'RESOLVED' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Clock className="h-3.5 w-3.5 text-amber-500" />
                  )}
                  {detail.status.replace('_', ' ')}
                </span>
              </div>

              {detail.aiSummary && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
                  <p className="flex items-center gap-1.5 font-bold">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                    WorkZen AI Triage Summary
                  </p>
                  <p className="mt-1 leading-relaxed">{detail.aiSummary}</p>
                </div>
              )}

              <div className="space-y-2.5">
                {(detail.messages || []).map((m) => (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    <p className="font-bold text-slate-800 dark:text-slate-200">
                      {m.senderRole === 'AI_COPILOT' ? 'WorkZen AI' : m.sender?.fullName || m.senderRole}
                    </p>
                    <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">{m.content}</p>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder="Reply to People Operations..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  onClick={sendMessage}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-4 py-2 text-xs font-semibold text-white dark:bg-emerald-600"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <NewTicketModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={(t) => {
          loadTickets();
          setSelectedId(t.id);
        }}
      />
    </AppShell>
  );
}
