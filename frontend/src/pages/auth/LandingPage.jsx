import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Radar,
  ShieldCheck,
  GitBranch,
  ArrowRight,
  CheckCircle2,
  Zap,
} from 'lucide-react';

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#070B14] text-white">
      {/* Nav */}
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-white shadow-lg shadow-emerald-500/25">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <span className="font-display text-xl font-bold tracking-tight">WorkZen</span>
            <span className="ml-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
              AI HR PLATFORM
            </span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Link
            to="/login"
            className="text-sm font-medium text-slate-300 transition hover:text-white"
          >
            Sign in
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            Launch Demo
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-7xl px-6 pb-20 pt-14 text-center">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-semibold text-emerald-300">
            <Zap className="h-3.5 w-3.5" />
            LangGraph Agentic Orchestration + RAG Policy Intelligence
          </span>
          <h1 className="mx-auto mt-6 max-w-4xl font-display text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            Resolve faster. Understand deeper.{' '}
            <span className="text-emerald-400">Prevent smarter.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
            WorkZen centralizes employee requests, eliminates duplicate tickets with semantic
            embeddings, answers policy questions with citations, and surfaces emerging
            organizational problems on the <strong className="text-white">AI Issue Radar</strong>.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-7 py-3.5 text-sm font-bold text-slate-950 shadow-xl shadow-emerald-500/20 transition hover:bg-emerald-400"
            >
              Explore Interactive Platform
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#features"
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900/80 px-7 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-slate-500"
            >
              See Architecture
            </a>
          </div>
        </motion.div>

        {/* Feature Grid */}
        <div id="features" className="mt-24 grid grid-cols-1 gap-6 text-left md:grid-cols-3">
          {[
            {
              icon: Radar,
              title: 'WorkZen AI Issue Radar',
              desc: 'Clusters related employee complaints, detects emerging trend spikes, and proposes root causes & preventive actions.',
            },
            {
              icon: GitBranch,
              title: 'LangGraph Resolution Copilot',
              desc: 'Orchestrates Smart Triage, semantic duplicate detection, policy RAG retrieval, and human-in-the-loop HR approval.',
            },
            {
              icon: ShieldCheck,
              title: 'RAG Policy & Knowledge Gaps',
              desc: 'Answers employee questions with exact policy citations and flags undocumented topics HR needs to clarify.',
            },
          ].map((f, idx) => {
            const Icon = f.icon;
            return (
              <div
                key={idx}
                className="rounded-3xl border border-slate-800 bg-[#0B1220] p-7 transition hover:border-emerald-500/40"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-display text-lg font-bold text-white">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.desc}</p>
                <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Production-ready & auditable
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
