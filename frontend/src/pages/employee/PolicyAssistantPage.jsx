import { useState } from 'react';
import { Sparkles, Send, BookOpen, AlertTriangle, Loader2 } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell.jsx';
import { api } from '../../services/api.js';
import { useToast } from '../../context/ToastContext.jsx';

const SAMPLE_QUESTIONS = [
  'How much is the home office ergonomic equipment stipend?',
  'How are engineering on-call rotations compensated?',
  'How many weeks of paid parental leave do we get?',
  'Can I expense a personal AI coding assistant subscription?',
];

export function PolicyAssistantPage() {
  const { showToast } = useToast();
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  const ask = async (qText) => {
    const query = (qText || question).trim();
    if (!query) return;
    setMessages((prev) => [...prev, { role: 'user', text: query }]);
    setQuestion('');
    setLoading(true);
    try {
      const res = await api.post('/ai/policy-ask', { question: query });
      setMessages((prev) => [
        ...prev,
        {
          role: 'ai',
          text: res.answer,
          citations: res.citations || [],
          confidence: res.confidence,
          knowledgeGapDetected: res.knowledgeGapDetected,
          provider: res.provider,
          isDemoFallback: res.isDemoFallback,
        },
      ]);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              WorkZen Policy Assistant (RAG)
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Ask any HR, payroll, remote work, or benefits question with verified policy citations.
            </p>
          </div>
        </div>

        {/* Sample Prompts */}
        <div className="flex flex-wrap gap-2">
          {SAMPLE_QUESTIONS.map((q) => (
            <button
              key={q}
              onClick={() => ask(q)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-emerald-500 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Chat Thread */}
        <div className="min-h-[380px] space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-800/40">
          {messages.length === 0 ? (
            <div className="flex h-72 flex-col items-center justify-center text-center text-slate-400">
              <Sparkles className="mb-3 h-10 w-10 text-emerald-500/60" />
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                Ask a question or click a sample prompt above
              </p>
              <p className="mt-1 max-w-md text-xs">
                WorkZen retrieves exact sections from your active HR policies and automatically logs
                knowledge gaps when policies are unclear.
              </p>
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-2xl p-4 text-sm ${
                  m.role === 'user'
                    ? 'ml-auto max-w-xl bg-navy-900 text-white dark:bg-emerald-600'
                    : 'border border-slate-200 bg-slate-50/70 text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
                }`}
              >
                <p className="whitespace-pre-line leading-relaxed">{m.text}</p>

                {m.role === 'ai' && (
                  <div className="mt-3 space-y-2 border-t border-slate-200/70 pt-3 dark:border-slate-800">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                        Confidence: {Math.round((m.confidence || 0) * 100)}%
                      </span>
                      {m.isDemoFallback && (
                        <span className="rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                          Demo Fallback Mode
                        </span>
                      )}
                      {m.knowledgeGapDetected && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 font-semibold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                          <AlertTriangle className="h-3 w-3" />
                          Logged as Policy Knowledge Gap
                        </span>
                      )}
                    </div>

                    {m.citations?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {m.citations.map((c, cIdx) => (
                          <span
                            key={cIdx}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:border-emerald-900 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <BookOpen className="h-3 w-3 text-emerald-500" />
                            {c.title} (v{c.version}) · {Math.round(c.score * 100)}%
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-500" />
              Searching policy chunks & generating cited answer...
            </div>
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask();
          }}
          className="flex gap-2"
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about PTO, payroll, remote stipend, parental leave..."
            className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            Ask AI
          </button>
        </form>
      </div>
    </AppShell>
  );
}
