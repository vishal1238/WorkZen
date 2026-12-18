import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  MapPin,
  MessageSquare,
  CheckCircle2,
  Send,
  Sparkles,
  CopyCheck,
  Radar,
  FileText,
  Clock,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell.jsx';
import { DecisionTimeline } from '../../components/ai/DecisionTimeline.jsx';
import { NewTicketModal } from '../../components/tickets/NewTicketModal.jsx';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

const TABS = [
  { key: 'ALL', label: 'All Requests' },
  { key: 'AWAITING_APPROVAL', label: 'Awaiting Approval' },
  { key: 'IN_REVIEW', label: 'In Review' },
  { key: 'DUPLICATE', label: 'Duplicates' },
  { key: 'RESOLVED', label: 'Resolved' },
];

export function HRWorkspace() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [tickets, setTickets] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [activeTab, setActiveTab] = useState('ALL');
  const [globalSearch, setGlobalSearch] = useState('');
  const [listSearch, setListSearch] = useState('');
  const [replyText, setReplyText] = useState('');
  const [suggesting, setSuggesting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const loadTickets = async () => {
    setLoading(true);
    try {
      const res = await api.get('/tickets');
      setTickets(res.tickets || []);
      if (!selectedId && res.tickets?.length > 0) {
        setSelectedId(res.tickets[0].id);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadDetail = async (id) => {
    if (!id) return;
    try {
      const res = await api.get(`/tickets/${id}`);
      setDetail(res.ticket);
      setReplyText(res.ticket.status === 'RESOLVED' ? '' : res.ticket.aiSuggestedReply || '');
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

  const filteredTickets = useMemo(() => {
    const q = (globalSearch || listSearch).toLowerCase();
    return tickets.filter((t) => {
      const tabOk = activeTab === 'ALL' || t.status === activeTab;
      const searchOk =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.ticketNumber.toLowerCase().includes(q) ||
        t.requester?.fullName?.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q);
      return tabOk && searchOk;
    });
  }, [tickets, activeTab, globalSearch, listSearch]);

  const handleApprove = async () => {
    if (!detail) return;
    try {
      await api.post(`/tickets/${detail.id}/approve`, {
        decision: 'APPROVED',
        editedReply: replyText,
      });
      showToast(`Resolution approved & sent for ${detail.ticketNumber}!`);
      setReplyText('');
      await loadTickets();
      await loadDetail(detail.id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSendMessage = async () => {
    if (!detail || !replyText.trim()) return;
    try {
      await api.post(`/tickets/${detail.id}/messages`, { content: replyText });
      showToast('Reply sent to employee');
      setReplyText('');
      await loadDetail(detail.id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSuggestFollowup = async () => {
    if (!detail) return;
    setSuggesting(true);
    try {
      const res = await api.post(`/tickets/${detail.id}/ai-suggest`, {});
      setReplyText(res.suggestion || '');
      showToast(`AI drafted follow-up (${res.provider})`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSuggesting(false);
    }
  };

  return (
    <AppShell
      globalSearch={globalSearch}
      setGlobalSearch={setGlobalSearch}
      onNewRequest={() => setModalOpen(true)}
    >
      {/* Page Header matching reference layout */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            HR Service & Intelligence Workspace
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-500">
            ApexNova Technologies · Central Request Triage & Resolution Copilot
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => navigate('/hr/radar')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Radar className="h-3.5 w-3.5 text-emerald-500" />
            AI Issue Radar
          </button>
          <button
            onClick={() => navigate('/hr/policies')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <FileText className="h-3.5 w-3.5 text-slate-500" />
            Manage Policies
          </button>
        </div>
      </div>

      {/* Segmented Filter Tabs */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-800/60">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === tab.key
                  ? 'bg-navy-900 text-white shadow-sm dark:bg-emerald-600'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="text-xs font-medium text-slate-500">
          Showing {filteredTickets.length} of {tickets.length} requests
        </span>
      </div>

      {/* Master-Detail Split View matching reference image */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left List Column */}
        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-800/40 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Employee Requests
            </h2>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              AI Triaged
            </span>
          </div>

          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              placeholder="Filter requests..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div className="max-h-[620px] space-y-2 overflow-y-auto pr-1">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
              ))
            ) : filteredTickets.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400">No matching requests found.</p>
            ) : (
              filteredTickets.map((t) => {
                const active = selectedId === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setSelectedId(t.id)}
                    className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition ${
                      active
                        ? 'border-emerald-500 bg-emerald-50/50 shadow-sm dark:border-emerald-500/70 dark:bg-emerald-950/20'
                        : 'border-slate-100 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/60'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      readOnly
                      className="mt-1.5 h-3.5 w-3.5 rounded border-slate-300 accent-emerald-600"
                    />
                    <img
                      src={
                        t.requester?.avatarUrl ||
                        `https://api.dicebear.com/9.x/avataaars/svg?seed=${t.requester?.fullName}`
                      }
                      alt=""
                      className="h-10 w-10 rounded-full bg-slate-100 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                          {t.requester?.fullName}
                        </p>
                        <span className="text-[10px] font-semibold text-slate-400">
                          {t.ticketNumber}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs font-medium text-slate-700 dark:text-slate-300">
                        {t.title}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1 truncate">
                          <MapPin className="h-3 w-3" />
                          {t.category}
                        </span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            t.isDuplicate
                              ? 'bg-amber-100 text-amber-800'
                              : t.status === 'RESOLVED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {t.status.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Detail Panel matching reference image */}
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-800/40 lg:col-span-8">
          {!detail ? (
            <div className="flex h-96 items-center justify-center text-sm text-slate-400">
              Select a request to inspect AI triage, policy citations, and decision timeline.
            </div>
          ) : (
            <div className="space-y-6">
              {/* Deep Navy & Emerald Banner Header */}
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0B1220] via-[#132238] to-[#064E3B] p-6 text-white">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                      <Sparkles className="h-3 w-3" />
                      {detail.category} · {detail.ticketNumber}
                    </span>
                    <h2 className="mt-2 font-display text-xl font-bold">{detail.title}</h2>
                  </div>
                  {detail.isDuplicate && (
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 px-3 py-1.5 text-xs font-bold text-amber-300">
                      <CopyCheck className="h-4 w-4" />
                      Duplicate ({Math.round((detail.duplicateScore || 0.85) * 100)}% match)
                    </span>
                  )}
                </div>
              </div>

              {/* Requester Header + Primary Action CTA */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <img
                    src={detail.requester?.avatarUrl}
                    alt=""
                    className="h-12 w-12 rounded-full border-2 border-emerald-500/30 bg-slate-100"
                  />
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      {detail.requester?.fullName}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {detail.requester?.jobTitle || 'Employee'} · {detail.requester?.location || 'Remote'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {detail.status !== 'RESOLVED' && (
                    <button
                      onClick={handleApprove}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-500"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Approve & Send Resolution
                    </button>
                  )}
                </div>
              </div>

              {/* Content + Overview Split matching reference */}
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="space-y-5 xl:col-span-8">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Request Description
                    </h4>
                    <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {detail.description}
                    </p>
                  </div>

                  {/* Conversation & AI Copilot Draft */}
                  <div>
                    <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                      Resolution Copilot & Messages
                    </h4>
                    <div className="space-y-2.5">
                      {(detail.messages || []).map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-2xl p-3.5 text-xs ${
                            m.senderRole === 'AI_COPILOT'
                              ? 'border border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100'
                              : m.senderRole === 'HR'
                                ? 'border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-900'
                                : 'border border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-900/50'
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between font-bold">
                            <span>
                              {m.senderRole === 'AI_COPILOT'
                                ? 'WorkZen AI Copilot'
                                : m.sender?.fullName || m.senderRole}
                            </span>
                            <span className="text-[10px] font-normal text-slate-400">
                              {new Date(m.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="leading-relaxed">{m.content}</p>
                        </div>
                      ))}
                    </div>

                    {/* Reply / Edit AI Draft */}
                    <div className="mt-3 rounded-2xl border border-slate-200 p-3 dark:border-slate-700">
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                          {detail.status === 'RESOLVED'
                            ? 'Send Follow-up Message (Ticket Resolved)'
                            : 'AI Suggested Resolution (Editable before Approval)'}
                        </label>
                        <button
                          type="button"
                          onClick={handleSuggestFollowup}
                          disabled={suggesting}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-60 dark:bg-emerald-950/50 dark:text-emerald-300"
                        >
                          <Sparkles className="h-3 w-3" />
                          {suggesting ? 'Drafting...' : 'AI Suggest Follow-up'}
                        </button>
                      </div>
                      <textarea
                        rows={3}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        className="w-full resize-none bg-transparent text-xs text-slate-800 outline-none dark:text-slate-100"
                        placeholder="Write or refine the HR response..."
                      />
                      <div className="mt-2 flex justify-end gap-2">
                        <button
                          onClick={handleSendMessage}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-navy-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-navy-800 dark:bg-slate-700"
                        >
                          <Send className="h-3 w-3" />
                          Send Message
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* AI Decision Timeline */}
                  <div>
                    <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                      AI Decision Timeline (LangGraph)
                    </h4>
                    <DecisionTimeline executions={detail.aiExecutions} />
                  </div>
                </div>

                {/* Right Overview Card matching reference image */}
                <div className="space-y-4 xl:col-span-4">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-900/60">
                    <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Overview
                    </h4>
                    <div className="mt-4 space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Status</span>
                        <span className="rounded-lg bg-white px-2 py-0.5 font-bold text-slate-800 shadow-sm dark:bg-slate-800 dark:text-slate-200">
                          {detail.status.replace('_', ' ')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Priority</span>
                        <span className="font-bold text-amber-600">{detail.priority}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">AI Confidence</span>
                        <span className="font-bold text-emerald-600">
                          {Math.round((detail.aiConfidence || 0.9) * 100)}%
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Est. Time Saved</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                          <Clock className="h-3 w-3" />
                          {detail.estimatedMinutesSaved} mins
                        </span>
                      </div>
                    </div>
                  </div>

                  {detail.duplicateOf && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs dark:border-amber-900 dark:bg-amber-950/30">
                      <p className="font-bold text-amber-800 dark:text-amber-300">
                        Semantic Duplicate Linked
                      </p>
                      <p className="mt-1 text-amber-700 dark:text-amber-200">
                        Matches {detail.duplicateOf.ticketNumber}: {detail.duplicateOf.title}
                      </p>
                    </div>
                  )}

                  {detail.issueCluster && (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs dark:border-emerald-900 dark:bg-emerald-950/30">
                      <p className="font-bold text-emerald-800 dark:text-emerald-300">
                        Issue Radar Cluster
                      </p>
                      <p className="mt-1 text-emerald-900 dark:text-emerald-100">
                        {detail.issueCluster.title}
                      </p>
                    </div>
                  )}
                </div>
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
