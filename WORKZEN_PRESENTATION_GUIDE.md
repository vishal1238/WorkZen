# WorkZen — Hackathon Presentation & Judge Defense Guide

> **Tagline:** Resolve faster. Understand deeper. Prevent smarter.

---

## 1. Project Introduction

### What is WorkZen?
**WorkZen** is an **AI-Powered Employee Service & HR Intelligence Platform** built as a modular-monolith SaaS application. It centralizes employee HR requests, automatically triages and detects duplicate tickets using LangGraph.js and semantic embeddings, answers employee questions from company HR policies using Retrieval-Augmented Generation (RAG), and surfaces recurring organizational problems through an interactive **WorkZen AI Issue Radar**.

### What Real-World Problem Does It Solve?
Modern HR and People Operations teams face three major bottlenecks:
1. **High Ticket Volume & Repetitive Questions:** Employees repeatedly ask the same questions about payroll cutoffs, remote work stipends, PTO, and benefits.
2. **Duplicate Complaints:** When a systemic issue occurs (such as a broken on-call payroll sync), dozens of employees file separate tickets describing the same problem in different words.
3. **Reactive Firefighting:** Traditional HR ticketing systems treat each ticket in isolation, so HR teams resolve individual symptoms instead of identifying and fixing the root cause.

### Who Are Its Target Users?
- **Employees:** Submit HR requests, track progress, chat with HR, receive notifications, and get instant, cited policy answers.
- **HR Partners / People Ops:** Triage incoming requests, review AI-drafted resolutions, approve sensitive decisions, monitor systemic issue clusters, manage HR policies, and track operational impact.
- **Organization Admins:** Manage departments, user accounts, RBAC permissions, and security/AI audit logs.

### How Is WorkZen Different from Traditional HRMS?
| Traditional HRMS / Ticketing | WorkZen |
| --- | --- |
| Manual ticket categorization & routing | **LangGraph.js 5-node AI pipeline** (`SmartTriageNode` → `SemanticDuplicateNode` → `PolicyRAGNode` → `ResolutionCopilotNode` → `HumanApprovalGate`) |
| Keyword-only search or static FAQs | **Hybrid RAG Policy Assistant** with source citations + automatic **Knowledge Gap Detection** |
| Treats every ticket as isolated | **Semantic Duplicate Detection** + **WorkZen AI Issue Radar** clustering & root-cause hypotheses |
| Unaudited AI or zero automation | **AI Decision Timeline** + **Human-in-the-Loop Approval** for sensitive payroll/high-priority decisions |

---

## 2. Complete Feature Explanation & Tech Used

### Technology Stack Summary (Implemented)
- **Frontend:** React 19, Vite 7, Tailwind CSS 3.4, Framer Motion, Recharts, Lucide React, React Router 7
- **Backend:** Node.js (ESM), Express 4, Zod, Helmet, CORS, `express-rate-limit`
- **Database & ORM:** PostgreSQL (Neon-ready) with Prisma ORM 6.19
- **AI & Orchestration:** LangChain.js (`@langchain/core`, `@langchain/google-genai`, `@langchain/groq`), LangGraph.js (`@langchain/langgraph`)
- **AI Models (Configurable via `.env`):** Primary LLM `gemini-3.5-flash-lite`, Fallback LLM `openai/gpt-oss-120b` (Groq), Embeddings `gemini-embedding-001` (with deterministic `workzen-semantic-hash-64` & Demo Fallback Mode)
- **Caching & Queues:** Redis (`ioredis`) & BullMQ with automatic in-memory TTL cache and in-process async queue fallback
- **Security:** JWT (`jsonwebtoken`), `bcryptjs`, Role-Based Access Control (`EMPLOYEE`, `HR`, `ADMIN`), multi-tenant `organizationId` isolation

---

### Implemented Features Across Dashboards

#### A. Employee Dashboard (`/employee` — `EmployeeDashboard.jsx` & `NewTicketModal.jsx`)
- **What it does:** Lets employees view their submitted requests, filter via global search, submit new requests, see AI triage summaries, and message HR.
- **How it works internally:** `POST /api/tickets` creates a `Ticket` + `TicketMessage` in PostgreSQL and triggers `runTicketWorkflow()` (LangGraph.js) synchronously (`runSyncAI: true`) or via `enqueueTicketAI()`.
- **Models & APIs:** `Ticket`, `TicketMessage`, `AIExecution`, `Approval` via `GET /api/tickets`, `POST /api/tickets`, `GET /api/tickets/:id`, `POST /api/tickets/:id/messages`.
- **Business benefit:** Employees get immediate feedback and faster resolution without waiting for manual triage.

#### B. RAG Policy Assistant (`/assistant` — `PolicyAssistantPage.jsx`)
- **What it does:** Interactive chat where employees ask HR policy questions and receive grounded answers with policy titles, versions, confidence scores, and knowledge-gap alerts.
- **How it works internally:** `POST /api/ai/policy-ask` checks the Redis/in-memory cache (`180s` TTL), runs `searchPolicyChunks()` (cosine similarity + keyword boost over `PolicyChunk`), logs a `KnowledgeGap` if `topScore < 0.5`, and invokes `invokeLLMWithFallback()`.
- **Models & APIs:** `Policy`, `PolicyChunk`, `KnowledgeGap` via `POST /api/ai/policy-ask`.
- **Business benefit:** Deflects routine policy tickets and tells HR exactly which policies are missing or unclear.

#### C. HR Service & Intelligence Workspace (`/hr/workspace` — `HRWorkspace.jsx` & `DecisionTimeline.jsx`)
- **What it does:** Master-detail workspace with status filter tabs (`All Requests`, `Awaiting Approval`, `In Review`, `Duplicates`, `Resolved`), global & list search, editable AI-suggested resolutions, **AI Suggest Follow-up** button, **Approve & Send Resolution**, **AI Decision Timeline**, and **Overview** card.
- **How it works internally:**
  - `POST /api/tickets/:id/approve` updates `Approval` (`APPROVED`/`REJECTED`), marks `Ticket` as `RESOLVED`, posts an `HR` `TicketMessage`, creates a `Notification` for the employee, and writes an `AuditLog`.
  - `POST /api/tickets/:id/ai-suggest` reads the full conversation + top-2 policy chunks to draft a fresh, non-repetitive follow-up reply.
- **Business benefit:** HR resolves tickets in one click with full AI transparency and human oversight.

#### D. WorkZen AI Issue Radar (`/hr/radar` — `IssueRadarPage.jsx` & `IssueRadarViz.jsx`)
- **What it does:** Animated radar UI displaying `IssueCluster` nodes sized/colored by severity (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`), trend spikes (e.g., `+68.4%`), AI root-cause hypotheses, recommended preventive actions, and linked evidence tickets.
- **How it works internally:** `GET /api/ai/radar` loads persisted `IssueCluster` records with linked `Ticket` records; `POST /api/ai/radar/analyze` runs `runIssueRadarAnalysis()` over up to 50 recent org tickets grouped by category.
- **Status distinction:** Fully functional UI and live LLM analysis endpoint; currently, `POST /api/ai/radar/analyze` returns live AI cluster analysis alongside persisted `IssueCluster` records without automatically mutating `IssueCluster` rows in the database (planned enhancement).

#### E. Impact Dashboard, Proactive Alerts & Knowledge Gaps (`/hr/impact` — `ImpactDashboardPage.jsx`)
- **What it does:** Displays KPI cards (**HR Hours Saved**, **Duplicates Avoided**, **Active Issue Clusters**, **Open Knowledge Gaps**), a Recharts `BarChart` of requests by category, **Proactive Anomaly Alerts**, and the **Smart Knowledge Gap Detection** table.
- **How it works internally:** `GET /api/ai/impact` aggregates live counts from `Ticket`, `IssueCluster`, `KnowledgeGap`, and `AIExecution`.

#### F. HR Policy Knowledge Base (`/hr/policies` — `PoliciesPage.jsx`)
- **What it does:** Lets HR/Admin upload new policies (`title`, `category`, `content`) or delete existing ones.
- **How it works internally:** `POST /api/policies` chunks policy text via `chunkPolicyText()`, generates embeddings via `embedText()`, stores `PolicyChunk` rows, and writes an `AuditLog`.

#### G. Admin & Governance Console (`/admin` — `AdminDashboard.jsx`)
- **What it does:** Displays organization overview, department creation, user directory with RBAC roles, and security/AI `AuditLog` history.
- **Models & APIs:** `Organization`, `Department`, `User`, `AuditLog` via `GET /api/admin/overview`, `POST /api/admin/departments`, `POST /api/admin/users`.

---

## 3. AI and RAG Implementation (Technical Deep Dive)

1. **LangGraph.js Orchestration (`backend/src/ai/workflows/ticketWorkflow.js`):**
   - Uses `StateGraph(TicketGraphState)` with 5 deterministic sequential nodes:
     1. `smartTriageNode` → classifies `category`, `priority`, `intent`, `confidence`.
     2. `duplicateCheckNode` → embeds `title + description` and scans active org `TicketEmbedding` rows; flags `isDuplicate` if cosine similarity `>= 0.78`.
     3. `policyRagNode` → retrieves top-3 `PolicyChunk` excerpts with relevance scores.
     4. `resolutionCopilotNode` → generates `aiSummary`, `suggestedReply`, and `requiresApproval` (true for `Payroll` or `HIGH`/`URGENT`).
     5. `humanApprovalGateNode` → updates `Ticket.status` (`DUPLICATE`, `AWAITING_APPROVAL`, or `IN_REVIEW`), inserts an `AI_COPILOT` message, and creates a `PENDING` `Approval` record when needed.
   - Every node logs an `AIExecution` row (`provider`, `model`, `status`, `latencyMs`, `citations`).

2. **Hybrid RAG & Knowledge Gap Detection (`vectorStore.js`, `knowledgeGapEngine.js`):**
   - `searchPolicyChunks()` computes cosine similarity between the query embedding and stored `PolicyChunk.embedding` (`Float[]`), then adds a keyword-overlap boost (`0.7 * sim + min(0.35, keywordHits * 0.08)`).
   - If `topScore < 0.5`, `recordKnowledgeGapIfLowConfidence()` creates or increments a `KnowledgeGap` record.

3. **LLM Fallback & Cost Optimization (`llmProvider.js`, `embeddingProvider.js`, `redis.js`):**
   - **Chain:** Primary `gemini-3.5-flash-lite` → Fallback `openai/gpt-oss-120b` via Groq → Demo Fallback Mode (`ENABLE_AI_DEMO_FALLBACK=true`).
   - **Cost Optimization:** Policy Q&A responses are cached for `180s` (`cacheGet`/`cacheSet`), policies are chunked once at upload time, and ticket triage uses a lightweight flash-lite model.

---

## 4. Technical Architecture

- **Modular Monolith:** Single Express API (`backend/src/app.js`) + React SPA (`frontend/src/App.jsx`) + PostgreSQL via Prisma (`backend/prisma/schema.prisma`).
- **Multi-Tenant Isolation:** Every authenticated request carries `req.user.organizationId` from the verified JWT (`auth.js`). All Prisma queries filter by `organizationId`, and `EMPLOYEE` users are scoped to `requesterId: req.user.id`.
- **Vector Storage Status:** Embeddings are stored as `Float[]` in PostgreSQL (`TicketEmbedding` and `PolicyChunk`) with Node.js cosine similarity, ensuring zero-extension compatibility on any PostgreSQL instance; migrating to native `pgvector` `<=>` operators is a clean drop-in enhancement for large scale.
- **Deployment (`render.yaml`):** `workzen-backend` (Render Web Service with `trust proxy: 1` and trailing-slash-safe CORS) + `workzen-frontend` (Render Static Site) + Neon PostgreSQL.

```mermaid
flowchart LR
    React["React + Vite Frontend"] -->|"/api/* + JWT"| Express["Express Modular Monolith"]
    Express --> Auth["JWT + RBAC + Rate Limit"]
    Express --> Queue["BullMQ / In-Process Queue"]
    Express --> LG["LangGraph.js StateGraph"]
    LG --> LLM["Gemini -> Groq -> Demo"]
    LG --> DB[("Neon PostgreSQL + Prisma")]
```

---

## 5. Live Website Demonstration Sequence (Connected Storyline)

Use one continuous storyline: **Cameron Williamson** (Employee) has a **home-office standing desk reimbursement rejected** and also wants to check **AI tooling reimbursement**.

1. **Landing & Login (`/`, `/login`):**
   - Click **Launch Demo** → select **Employee (`employee@workzen.ai`)** → **Sign In**.
   - *Say:* "WorkZen supports role-based workspaces for Employees, HR Partners, and Admins with organization-level data isolation."
2. **Employee Submits Request (`/employee` → `+ New Request`):**
   - Enter Subject: `Standing desk reimbursement rejected in Expensify`
   - Enter Details: `I bought an ergonomic standing desk for $550 under the $1,000 home office stipend, but Expensify rejected my claim. Which category code should I use?`
   - Click **Submit & Triage**.
   - *Output:* Ticket `WZ-10xx` appears immediately with AI Triage Summary (`Remote Work`, matched `Hybrid & Remote Work Policy 2026`).
   - *Say:* "Behind the scenes, LangGraph just ran 5 steps: triage, semantic duplicate check, policy RAG, resolution drafting, and routing."
3. **Employee Asks Policy Assistant (`/assistant`):**
   - Click **Policy AI** in the top bar → click sample prompt `"Can I expense a personal AI coding assistant subscription?"`.
   - *Output:* AI notes low policy coverage and displays **Logged as Policy Knowledge Gap**.
   - *Say:* "When a policy doesn't cover a question, WorkZen doesn't hallucinate—it flags a Knowledge Gap for HR."
4. **HR Workspace & AI Decision Timeline (`/hr/workspace`):**
   - Logout → sign in as **HR Partner (`hr@workzen.ai`)**.
   - Click Cameron's new ticket (or `WZ-1041` awaiting approval). Point to the **AI Decision Timeline** on the bottom-right/center and **Overview** card on the right.
   - Click **Approve & Send Resolution** (or **AI Suggest Follow-up** on a resolved ticket).
   - *Say:* "HR sees every LangGraph step, model, latency, and policy citation, and keeps human approval in the loop for sensitive decisions."
5. **WorkZen AI Issue Radar (`/hr/radar`):**
   - Click **AI Issue Radar** in the sidebar → click cluster nodes → click **Run Live AI Radar Scan**.
   - *Say:* "This is our centerpiece: instead of just closing tickets, WorkZen clusters recurring complaints, detects a +68.4% payroll spike, identifies the root cause, and recommends preventive action."
6. **Impact & Knowledge Gaps (`/hr/impact`):**
   - Click **Impact & Alerts** → show **HR Hours Saved**, **Duplicates Avoided**, Recharts category chart, and the newly logged **Knowledge Gap**.

---

## 6. Hackathon Presentation Script

### 30-Second Opening Pitch
> "Every day, HR teams drown in repetitive questions and duplicate tickets—while missing the systemic problems hiding underneath. Meet **WorkZen**: an AI-powered Employee Service & HR Intelligence Platform. Using **LangGraph.js**, **RAG**, and **semantic embeddings**, WorkZen triages requests, eliminates duplicates, answers policy questions with citations, and surfaces root causes on an interactive **AI Issue Radar**. WorkZen doesn't just resolve tickets faster—it helps HR understand deeper and prevent smarter."

### 5–7 Minute Presentation & Demo Script
- **0:00–0:45 (Problem & Vision):** Introduce the 3 HR pain points (repetitive tickets, duplicates, reactive firefighting) and WorkZen's tagline.
- **0:45–2:00 (Employee Experience):** Log in as Employee, submit the standing desk request, show instant LangGraph triage, then test the RAG Policy Assistant and Knowledge Gap detection.
- **2:00–3:45 (HR Workspace & Human-in-the-Loop):** Log in as HR Partner, show the master-detail workspace, AI Decision Timeline, editable AI draft, **AI Suggest Follow-up**, and one-click Approval.
- **3:45–5:15 (AI Issue Radar & Impact):** Open **AI Issue Radar**, inspect the `+68.4%` Q4 On-Call Payroll cluster, show root cause & preventive action, then show **Impact & Alerts**.
- **5:15–6:00 (Architecture & Conclusion):** Briefly summarize the modular monolith, Gemini → Groq → Demo fallback resilience, and future roadmap.

### 2-Minute Technical Architecture Explanation
> "WorkZen is built as a modular monolith with React 19, Vite, and Tailwind on the frontend, and Node.js, Express, Prisma, and PostgreSQL on the backend. When an employee submits a request, it enters a 5-node **LangGraph.js StateGraph**: Smart Triage, Semantic Duplicate Check using cosine similarity over ticket embeddings, Hybrid Policy RAG over chunked HR policies, Resolution Copilot, and a Human Approval Gate. Every node logs its provider, model, latency, and citations to an `AIExecution` table. For resilience and cost control, we cache policy Q&A in Redis (with an in-memory TTL fallback), queue async jobs via BullMQ, and wrap LLM calls in a fallback chain from **Gemini** to **Groq (GPT-OSS 120B)** to a clearly labeled **Demo Fallback Mode**."

### Strong Conclusion
> "WorkZen turns HR from a reactive helpdesk into a proactive intelligence engine—saving hours every week, preventing duplicate work, and catching organizational issues early. With native `pgvector` indexing, PDF ingestion, and Slack/Teams integrations on our roadmap, WorkZen is ready to scale."

---

## 7. Judge Questions & Answers (30 Key Questions)

1. **Q: How is WorkZen different from a standard chatbot or Zendesk?**  
   A: Standard chatbots only answer FAQs. WorkZen orchestrates a 5-step LangGraph workflow with semantic duplicate detection, policy citations, human approval gates, and an AI Issue Radar that diagnoses systemic root causes.
2. **Q: What happens if your Gemini API key hits a rate limit or quota error during a live demo?**  
   A: `invokeLLMWithFallback()` in `llmProvider.js` automatically falls back to `openai/gpt-oss-120b` on Groq, and if both are unavailable, switches to a clearly labeled Demo Fallback Mode (`isDemoFallback: true`).
3. **Q: How do you prevent the AI from hallucinating HR policies?**  
   A: The Policy Assistant retrieves top-3 chunks from `PolicyChunk` using hybrid similarity, cites exact policy titles and versions, and logs a `KnowledgeGap` when confidence is below `0.5` instead of inventing rules.
4. **Q: Why use LangGraph.js instead of a single LLM prompt?**  
   A: LangGraph gives us explicit state, modular nodes, deterministic routing (like pausing at `HumanApprovalGate` for sensitive payroll tickets), and per-step observability in `AIExecution`.
5. **Q: How does Semantic Duplicate Detection work?**  
   A: `duplicateEngine.js` embeds the ticket's title and description, computes cosine similarity against all active `TicketEmbedding` rows in the same organization, and flags duplicates at `>= 0.78`.
6. **Q: Why did you store embeddings as `Float[]` in Prisma instead of native `pgvector` SQL?**  
   A: Storing `Float[]` lets WorkZen run on any PostgreSQL instance (local Windows Postgres or Neon) without requiring extension setup, while keeping the architecture ready to swap in `pgvector` `<=>` operators for high scale.
7. **Q: How do you ensure sensitive HR actions aren't auto-approved by AI?**  
   A: `resolutionCopilotNode` sets `requiresApproval: true` for `Payroll` or `HIGH`/`URGENT` tickets, routing them to `AWAITING_APPROVAL` and creating a `PENDING` `Approval` record that requires an HR or Admin user to click Approve.
8. **Q: How is multi-tenant data isolation enforced?**  
   A: `authenticate` middleware extracts `organizationId` from the verified JWT, and every controller query scopes by `req.user.organizationId`. Employees are further restricted to `requesterId: req.user.id`.
9. **Q: How do you handle Role-Based Access Control (RBAC)?**  
   A: Backend routes use `requireRole('HR', 'ADMIN')` and `requireRole('ADMIN')` in `rbac.js`, and frontend routes use `ProtectedRoute` in `AppRoutes.jsx`.
10. **Q: What is Smart Knowledge Gap Detection?**  
    A: When an employee asks a policy question and `searchPolicyChunks` returns a top score `< 0.5`, `knowledgeGapEngine.js` creates or increments a `KnowledgeGap` record so HR knows which policies to write next.
11. **Q: How does the AI Issue Radar work?**  
    A: It surfaces `IssueCluster` records with severity, trend percentage spikes, root-cause hypotheses, preventive actions, and linked tickets, and lets HR trigger a live LLM scan over the 50 most recent tickets.
12. **Q: Is the AI Issue Radar currently mutating database clusters on scan?**  
    A: Currently, `GET /api/ai/radar` reads persisted `IssueCluster` records and `POST /api/ai/radar/analyze` returns live LLM cluster analysis; auto-upserting new clusters into PostgreSQL is on our immediate roadmap.
13. **Q: How do you optimize LLM API costs?**  
    A: We cache Policy Assistant answers for 180 seconds, chunk & embed policies once on upload, use a lightweight flash-lite model for triage, and support deterministic local fallbacks.
14. **Q: How does caching work if Redis isn't running?**  
    A: `redis.js` connects via `ioredis` when `REDIS_URL` is configured and transparently falls back to an in-memory TTL `Map` locally or on free tiers.
15. **Q: How do background jobs work without Redis?**  
    A: `aiQueue.js` uses BullMQ when Redis is available and falls back to non-blocking `setImmediate` execution otherwise.
16. **Q: What happens when HR clicks "AI Suggest Follow-up" on a resolved ticket?**  
    A: `POST /api/tickets/:id/ai-suggest` reads the full `TicketMessage` transcript and top-2 policy chunks to draft a fresh, context-aware follow-up instead of repeating earlier replies.
17. **Q: How do you validate user inputs?**  
    A: Every endpoint validates request payloads with `zod` schemas (e.g., `loginSchema`, `createTicketSchema`, `askSchema`) and returns structured `400` errors via `errorHandler.js`.
18. **Q: How do you protect against API abuse or brute force?**  
    A: We apply `helmet`, strict origin `cors`, and `express-rate-limit` (`apiLimiter`: 500 req/15m, `aiLimiter`: 40 req/min) with `trust proxy: 1` for Render.
19. **Q: Why choose a Modular Monolith over microservices?**  
    A: For a hackathon and early-stage SaaS, a modular monolith keeps latency low, simplifies Prisma transactions, deploys cleanly on Render free tier, and keeps clean module boundaries (`ai/`, `controllers/`, `routes/`) for future extraction.
20. **Q: Why PostgreSQL + Prisma?**  
    A: Relational integrity for tickets, approvals, audit logs, and multi-tenancy, plus type-safe queries and easy Neon serverless hosting.
21. **Q: Can WorkZen track AI auditability for compliance?**  
    A: Yes. Every LangGraph node logs to `AIExecution`, and every login, approval, status change, policy upload, and user creation logs to `AuditLog`.
22. **Q: How do you handle policy updates?**  
    A: HR uploads a policy via `PoliciesPage.jsx` (`POST /api/policies`); WorkZen automatically chunks it (`chunkPolicyText`), embeds each chunk, and makes it immediately searchable by RAG.
23. **Q: What if an employee submits a ticket in a non-English or ambiguous phrasing?**  
    A: When live Gemini/Groq LLMs are enabled, semantic understanding handles varied phrasing; in Demo Fallback Mode, keyword rules classify core categories.
24. **Q: How is the Impact Dashboard calculated?**  
    A: `getImpactDashboard` aggregates real database counts from `Ticket`, `IssueCluster`, `KnowledgeGap`, and `AIExecution` (e.g., summing `estimatedMinutesSaved` across tickets).
25. **Q: What was the hardest technical challenge you solved?**  
    A: Ensuring seamless end-to-end reliability across local and cloud environments—specifically handling LLM model deprecations/quotas with a 3-tier fallback and keeping Redis/BullMQ optional without breaking async workflows.
26. **Q: How do you test the system?**  
    A: `backend/tests/api.test.js` runs end-to-end integration tests with Node's built-in test runner (`npm test`), verifying auth, RBAC (`403` check), LangGraph ticket creation, RAG policy Q&A, AI Radar, and HR approval.
27. **Q: Is the UI responsive and accessible in dark mode?**  
    A: Yes. Built with Tailwind CSS (`darkMode: 'class'`), `ThemeContext`, responsive CSS grids, skeleton loaders, and toast notifications.
28. **Q: How is the project deployed?**  
    A: Using `render.yaml` Blueprint: a Node Web Service (`workzen-backend`), a Static Site (`workzen-frontend`), and Neon PostgreSQL.
29. **Q: What is the business ROI for an HR team?**  
    A: Faster first-response times via instant triage/drafting, fewer duplicate tickets to process, self-service policy deflection, and proactive prevention of recurring org-wide issues.
30. **Q: What are your next 3 planned features after the hackathon?**  
    A: (1) Native `pgvector` HNSW indexes for large-scale search, (2) automatic `IssueCluster` persistence on live radar scans, and (3) PDF/DOCX policy upload parsing with Slack/Teams notifications.
