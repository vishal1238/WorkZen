<div align="center">

# WorkZen

### AI-Powered Employee Service & HR Intelligence Platform

**Resolve faster. Understand deeper. Prevent smarter.**

[![Node.js](https://img.shields.io/badge/Node.js-24%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://neon.tech/)
[![Prisma](https://img.shields.io/badge/Prisma-6.19-2D3748?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![LangGraph](https://img.shields.io/badge/LangGraph.js-0.2-10B981?style=for-the-badge)](https://langchain-ai.github.io/langgraphjs/)
[![Render](https://img.shields.io/badge/Deploy-Render-46E3B7?style=for-the-badge&logo=render&logoColor=black)](https://render.com/)

[Architecture Docs](./docs/ARCHITECTURE.md) · [Workflow Docs](./docs/WORKFLOW.md) · [Render Blueprint](./render.yaml)

</div>

---

## Overview

**WorkZen** is a modular-monolith enterprise SaaS platform built for modern People Operations teams. Rather than acting as a passive ticketing queue, WorkZen combines **LangGraph.js agentic orchestration**, **Retrieval-Augmented Generation (RAG)**, **semantic vector duplicate detection**, and an interactive **AI Issue Radar** to resolve employee requests faster while uncovering systemic organizational problems before they escalate.

---

## Problem Statement & Proposed Solution

### The Problem
- **Repetitive Ticket Floods:** HR teams spend significant time answering the same policy questions (PTO, stipends, payroll cutoffs) and triaging duplicate complaints.
- **Siloed Root Causes:** Individual tickets mask systemic issues (such as a broken PagerDuty-to-Payroll sync affecting an entire engineering org).
- **Ungrounded or Risky Automation:** Pure LLM auto-replies without policy citations or human approval gates create compliance and payroll risk.

### The WorkZen Solution
1. **LangGraph.js Ticket Pipeline:** Every submitted request flows through a 5-node `StateGraph`: Smart Triage → Semantic Duplicate Check → Policy RAG Retrieval → Resolution Copilot → Human-in-the-Loop Approval Gate.
2. **RAG Policy Assistant & Knowledge Gap Detection:** Employees get instant, policy-cited answers; low-confidence queries are automatically logged as `KnowledgeGap` items for HR.
3. **WorkZen AI Issue Radar:** Clusters related complaints, surfaces trend spikes, proposes root-cause hypotheses, and recommends preventive actions with supporting ticket evidence.
4. **Resilient Multi-Provider AI:** Configurable primary LLM (`gemini-3.5-flash-lite`), automatic fallback (`openai/gpt-oss-120b` via Groq), and a clearly labeled Demo Fallback Mode when API keys are absent or quota is exceeded.

---

## Key Features & Unique Innovations

| Feature | Description |
| --- | --- |
| **WorkZen AI Issue Radar** | Interactive animated radar visualization (`IssueRadarViz.jsx`) displaying clustered organizational issues, severity levels, trend deltas, root-cause hypotheses, and preventive actions. |
| **AI Decision Timeline** | Step-by-step audit trail (`DecisionTimeline.jsx`) of every LangGraph node (`SmartTriageNode`, `SemanticDuplicateNode`, `PolicyRAGNode`, `ResolutionCopilotNode`, `HumanApprovalGate`), including provider, model, latency, and citations. |
| **Semantic Duplicate Detection** | Computes embeddings (`embedText`) and cosine similarity across active organization tickets (`TicketEmbedding`) to automatically flag and link duplicates (`DUPLICATE`). |
| **RAG Policy Assistant** | Hybrid vector + keyword retrieval over chunked HR policies (`PolicyChunk`) with confidence scoring and source citations. |
| **Smart Knowledge Gap Detection** | Automatically records `KnowledgeGap` entries whenever employee policy questions score below the confidence threshold (`< 0.5`). |
| **Human-in-the-Loop Approval** | Sensitive categories (e.g., `Payroll`, `HIGH`/`URGENT` priority) pause at `AWAITING_APPROVAL` with an editable AI-drafted resolution and **AI Suggest Follow-up** copilot. |
| **Impact & Proactive Alerts** | Tracks estimated HR hours saved, duplicates avoided, category breakdown charts (Recharts), and proactive anomaly alerts. |

---

## Role-Based Dashboards

- **Employee (`/employee`, `/assistant`):** Submit requests (`NewTicketModal`), track ticket status, view AI triage summaries, message HR, receive notifications, and query the RAG Policy Assistant.
- **HR Partner (`/hr/workspace`, `/hr/radar`, `/hr/impact`, `/hr/policies`):** Master-detail workspace with segmented status filters, global search, editable AI drafts, conversation-aware **AI Suggest Follow-up**, human approval workflow, AI Issue Radar, Impact Dashboard, and Policy Knowledge Base management.
- **Admin (`/admin`):** Manage departments, inspect the organization user directory & RBAC roles, review security/AI audit logs, and access all HR intelligence views.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 7, Tailwind CSS 3.4, Framer Motion, Lucide React, Recharts, React Router 7 |
| **Backend** | Node.js (ESM), Express 4, Zod validation, Helmet, CORS, Express Rate Limit |
| **Database & ORM** | PostgreSQL (Neon-ready), Prisma ORM 6.19 |
| **AI & Orchestration** | LangChain.js (`@langchain/core`, `@langchain/google-genai`, `@langchain/groq`), LangGraph.js (`@langchain/langgraph`) |
| **Models (Configurable)** | Primary LLM: `gemini-3.5-flash-lite` · Fallback LLM: `openai/gpt-oss-120b` (Groq) · Embeddings: `gemini-embedding-001` |
| **Caching & Queues** | Redis (`ioredis`) & BullMQ with automatic in-memory TTL cache and in-process async queue fallback |
| **Auth & Security** | JWT (`jsonwebtoken`), `bcryptjs`, Role-Based Access Control (`EMPLOYEE`, `HR`, `ADMIN`), organization-level data isolation |
| **Deployment** | Render (`render.yaml` Blueprint for Web Service + Static Site) |

---

## High-Level System Architecture

```mermaid
flowchart LR
    UI["React + Vite SPA"] -->|REST + JWT| API["Express.js Modular Monolith"]
    API --> Auth["JWT + RBAC + Rate Limiter"]
    API --> Queue["BullMQ / In-Process Queue"]
    API --> Cache["Redis / In-Memory TTL Cache"]
    API --> DB[("PostgreSQL + Prisma ORM")]
    API --> LG["LangGraph.js StateGraph"]
    LG --> Primary["Gemini (gemini-3.5-flash-lite)"]
    LG --> Fallback["Groq (openai/gpt-oss-120b)"]
    LG --> Demo["Demo Fallback Mode"]
    LG --> RAG["Hybrid Policy RAG & Embeddings"]
```

For detailed component, database ER, and deployment diagrams, see [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

---

## Project Folder Structure

```text
HR/
├── dev.mjs                         # Unified local dev runner (backend + frontend)
├── package.json                    # Root monorepo script (npm run dev)
├── render.yaml                     # Render Blueprint deployment config
├── docs/
│   ├── ARCHITECTURE.md             # System, DB ER, RAG & security architecture
│   └── WORKFLOW.md                 # Step-by-step workflows & end-to-end journey
├── backend/
│   ├── .env.example                # Backend environment template
│   ├── package.json
│   ├── prisma/
│   │   ├── schema.prisma           # 13 relational models + enums
│   │   └── seed.js                 # Synthetic org, users, policies, clusters & tickets
│   ├── tests/
│   │   └── api.test.js             # End-to-end API & LangGraph integration tests
│   └── src/
│       ├── app.js                  # Express app, trust proxy, CORS, helmet, routes
│       ├── server.js               # HTTP server entry point
│       ├── config/                 # env.js, db.js, redis.js
│       ├── middleware/             # auth.js, rbac.js, rateLimiter.js, errorHandler.js
│       ├── controllers/            # auth, ticket, ai, policy, admin controllers
│       ├── routes/                 # authRoutes, ticketRoutes, aiRoutes, policyRoutes, adminRoutes
│       ├── queues/                 # aiQueue.js (BullMQ + in-process fallback)
│       └── ai/
│           ├── providers/          # llmProvider.js, embeddingProvider.js
│           ├── rag/                # vectorStore.js (chunking + hybrid cosine search)
│           ├── engines/            # duplicateEngine.js, radarEngine.js, knowledgeGapEngine.js
│           └── workflows/          # ticketWorkflow.js (LangGraph StateGraph)
└── frontend/
    ├── .env.example                # Frontend environment template
    ├── package.json
    ├── vite.config.js              # Dev proxy (/api -> http://localhost:5000)
    └── src/
        ├── App.jsx, main.jsx, index.css
        ├── context/                # AuthContext.jsx, ThemeContext.jsx, ToastContext.jsx
        ├── services/               # api.js
        ├── routes/                 # AppRoutes.jsx
        ├── components/
        │   ├── layout/             # AppShell.jsx
        │   ├── ai/                 # IssueRadarViz.jsx, DecisionTimeline.jsx
        │   └── tickets/            # NewTicketModal.jsx
        └── pages/
            ├── auth/               # LandingPage.jsx, LoginPage.jsx
            ├── employee/           # EmployeeDashboard.jsx, PolicyAssistantPage.jsx
            ├── hr/                 # HRWorkspace.jsx, IssueRadarPage.jsx, ImpactDashboardPage.jsx, PoliciesPage.jsx
            └── admin/              # AdminDashboard.jsx
```

---

## Database Architecture

WorkZen models multi-tenant HR operations in [backend/prisma/schema.prisma](./backend/prisma/schema.prisma):
- **Tenancy & Access:** `Organization` → `Department`, `User` (`EMPLOYEE`, `HR`, `ADMIN`), `AuditLog`, `Notification`
- **Service & AI Triage:** `Ticket` → `TicketMessage`, `TicketEmbedding`, `Approval`, `AIExecution`
- **Knowledge & Intelligence:** `Policy` → `PolicyChunk`, `IssueCluster`, `KnowledgeGap`

---

## API Endpoints

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Service health & active AI provider mode |
| `POST` | `/api/auth/login` | Public | Authenticate user & issue JWT |
| `POST` | `/api/auth/register` | Public | Register a new `EMPLOYEE` account |
| `GET` | `/api/auth/me` | Authenticated | Fetch current authenticated user profile |
| `GET` | `/api/tickets` | Authenticated | List organization tickets (scoped for `EMPLOYEE`) |
| `POST` | `/api/tickets` | Authenticated | Create ticket & trigger LangGraph AI workflow |
| `GET` | `/api/tickets/:id` | Authenticated | Get ticket detail, messages, approvals & `AIExecution` timeline |
| `POST` | `/api/tickets/:id/messages` | Authenticated | Append employee or HR message |
| `PATCH` | `/api/tickets/:id/status` | `HR`, `ADMIN` | Update ticket status |
| `POST` | `/api/tickets/:id/approve` | `HR`, `ADMIN` | Approve or reject AI-proposed resolution |
| `POST` | `/api/tickets/:id/ai-suggest` | `HR`, `ADMIN` | Generate conversation-aware follow-up draft |
| `POST` | `/api/ai/policy-ask` | Authenticated | Query RAG Policy Assistant & track knowledge gaps |
| `GET` | `/api/ai/radar` | `HR`, `ADMIN` | Fetch `IssueCluster` data for AI Issue Radar |
| `POST` | `/api/ai/radar/analyze` | `HR`, `ADMIN` | Run live AI Radar analysis across recent tickets |
| `GET` | `/api/ai/impact` | `HR`, `ADMIN` | Retrieve KPIs, category breakdown, alerts & knowledge gaps |
| `GET` | `/api/ai/knowledge-gaps` | `HR`, `ADMIN` | List detected policy knowledge gaps |
| `GET` | `/api/policies` | Authenticated | List active HR policies |
| `POST` | `/api/policies` | `HR`, `ADMIN` | Upload, chunk, and embed a new HR policy |
| `DELETE` | `/api/policies/:id` | `HR`, `ADMIN` | Delete an HR policy |
| `GET` | `/api/admin/notifications` | Authenticated | Fetch user/org notifications |
| `PATCH` | `/api/admin/notifications/:id/read` | Authenticated | Mark notification as read |
| `GET` | `/api/admin/overview` | `ADMIN` | Organization, departments, users & audit logs |
| `POST` | `/api/admin/departments` | `ADMIN` | Create a department |
| `POST` | `/api/admin/users` | `ADMIN` | Provision a user with RBAC role |

---

## Local Installation & Setup

### Prerequisites
- Node.js `v20+` (tested on `v24.19.0`)
- PostgreSQL database (local PostgreSQL or cloud [Neon](https://neon.tech))

### 1. Configure Environment Variables

**Backend (`backend/.env`):** Copy `backend/.env.example` to `backend/.env`:
```env
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/workzen?schema=public"
JWT_SECRET="replace-with-a-strong-secret"
JWT_EXPIRES_IN="7d"
GEMINI_API_KEY=""
GEMINI_MODEL="gemini-3.5-flash-lite"
GEMINI_EMBEDDING_MODEL="gemini-embedding-001"
GROQ_API_KEY=""
GROQ_MODEL="openai/gpt-oss-120b"
ENABLE_AI_DEMO_FALLBACK=true
REDIS_URL=""
```

**Frontend (`frontend/.env`):** Leave `VITE_API_URL` empty locally so Vite proxies `/api` to `http://localhost:5000`.

### 2. Install, Migrate, Seed & Run
```bash
# Install dependencies
cd backend && npm install
cd ../frontend && npm install

# Push Prisma schema & seed demo data
cd ../backend
npx prisma generate
npx prisma db push
npm run seed

# Run both backend and frontend from the root directory
cd ..
npm run dev
```

Open `http://localhost:5173`.

### 3. Run Tests
```bash
cd backend
npm test
```

---

## Demo Accounts

Password for all seeded accounts: `WorkZen@2026`

| Role | Email | Default Route |
| --- | --- | --- |
| **HR Partner** | `hr@workzen.ai` | `/hr/workspace` |
| **Employee** | `employee@workzen.ai` | `/employee` |
| **Admin** | `admin@workzen.ai` | `/admin` |

---

## Render Deployment

The included [render.yaml](./render.yaml) deploys the complete demo on Render's free tier:

- `workzen-frontend` — a free static site.
- `workzen-backend` — a free Node web service, with `/api/health` as its health check.
- `workzen-db` — a free Render Postgres database.

1. Push the repository to GitHub (`.env` and `node_modules` are excluded via `.gitignore`).
2. In Render, select **New → Blueprint**, connect this repository, and use `render.yaml` from the default branch.
3. Select **Apply**. Render provisions all three services, generates `JWT_SECRET`, connects the database, and wires the frontend/API URLs automatically.
4. Optionally enter `GEMINI_API_KEY` and/or `GROQ_API_KEY` in the backend environment. Without them, the app uses its built-in demo AI fallback.

On the first deploy the build creates the schema and inserts demo data only if the database is empty. Later deploys preserve existing data. To deliberately reset the demo dataset, run `npm run seed` against the target database; that command deletes existing application data first.

This configuration is intended for a portfolio/demo. Render's free web service sleeps after 15 minutes idle (the first request can take about a minute), and its free Postgres database expires after 30 days. Do not store real employee information on this deployment.

---

## Security & Scalability Considerations

- **Multi-Tenant Isolation:** Every database query in controllers scopes by `req.user.organizationId` derived from the verified JWT.
- **RBAC & Input Validation:** Route-level `requireRole(...)` guards and Zod schema validation on request bodies.
- **Abuse Protection:** `helmet` security headers, origin-checked `cors`, `trust proxy` configuration for reverse proxies, and dual-tier `express-rate-limit` (`apiLimiter` and `aiLimiter`).
- **AI Resilience:** Caching via Redis/in-memory TTL (`cacheGet`/`cacheSet`), BullMQ async job support, and automatic Gemini → Groq → Demo Fallback chain.

---

## Current Limitations & Future Enhancements

### Current Limitations
- Vector similarity currently stores embeddings as `Float[]` in PostgreSQL and computes cosine similarity in Node.js (`vectorStore.js`, `duplicateEngine.js`) rather than native `pgvector` `<=>` SQL operators, which keeps local/free-tier setup zero-extension but limits scale to thousands of chunks/tickets per org.
- `runIssueRadarAnalysis` returns live LLM cluster analysis alongside persisted `IssueCluster` records without automatically mutating `IssueCluster` rows on every scan.
- Policies are uploaded as structured text rather than binary PDF/DOCX parsing.

### Planned Enhancements
- Native `pgvector` `vector` column indexes (`HNSW`/`IVFFlat`) for large-scale semantic search.
- Automatic `IssueCluster` upsert & ticket re-linking when `POST /api/ai/radar/analyze` runs.
- PDF/DOCX policy ingestion pipeline and Slack/Microsoft Teams webhook integrations.
