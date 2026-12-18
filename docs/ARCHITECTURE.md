# WorkZen — System Architecture

This document describes the technical architecture of **WorkZen** based on the implemented modular-monolith codebase.

---

## 1. High-Level System Architecture

WorkZen separates presentation (`frontend/`) from business logic, AI orchestration, and persistence (`backend/`) while keeping deployment simple via a single Node.js API service and a static React bundle.

```mermaid
flowchart TB
    subgraph Client["Frontend (React 19 + Vite + Tailwind)"]
        UI["Pages: Employee / HR / Admin / Assistant"]
        CTX["Contexts: AuthContext, ThemeContext, ToastContext"]
        API_CLIENT["Fetch Client (src/services/api.js)"]
    end

    subgraph Server["Backend Modular Monolith (Express.js)"]
        MW["Middleware: Helmet, CORS, RateLimiter, JWT Auth, RBAC"]
        CTRL["Controllers: Auth, Ticket, AI, Policy, Admin"]
        QUEUE["Job Queue: aiQueue.js (BullMQ / In-Process)"]
        CACHE["Cache: redis.js (IORedis / In-Memory TTL)"]
        LG["LangGraph.js: ticketWorkflow.js"]
        RAG["RAG & Engines: vectorStore, duplicateEngine, radarEngine, knowledgeGapEngine"]
        LLM["LLM & Embedding Providers: Gemini -> Groq -> Demo Fallback"]
    end

    subgraph Data["Data & External Services"]
        PG[("PostgreSQL (Neon / Local) via Prisma ORM")]
        REDIS[("Redis (Optional)")]
        GEMINI["Google Gemini API"]
        GROQ["Groq API"]
    end

    UI --> CTX --> API_CLIENT
    API_CLIENT -->|"HTTPS / JSON + Bearer JWT"| MW
    MW --> CTRL
    CTRL --> PG
    CTRL --> CACHE
    CTRL --> QUEUE
    CTRL --> LG
    CTRL --> RAG
    QUEUE --> LG
    CACHE -.-> REDIS
    LG --> RAG
    LG --> LLM
    RAG --> PG
    LLM --> GEMINI
    LLM --> GROQ
```

---

## 2. Frontend Architecture

- **Entry & Routing:** [main.jsx](file:///c:/Users/weber/Desktop/HR/frontend/src/main.jsx) mounts [App.jsx](file:///c:/Users/weber/Desktop/HR/frontend/src/App.jsx), wrapping `BrowserRouter` in `ThemeProvider`, `ToastProvider`, and `AuthProvider`. [AppRoutes.jsx](file:///c:/Users/weber/Desktop/HR/frontend/src/routes/AppRoutes.jsx) enforces role-based route protection via `ProtectedRoute`.
- **Layout Shell:** [AppShell.jsx](file:///c:/Users/weber/Desktop/HR/frontend/src/components/layout/AppShell.jsx) provides the collapsible deep-navy sidebar, curved active tab cutout (`sidebar-active-cutout` in `index.css`), global search bar, notification popover, and light/dark theme toggle.
- **API Communication:** [api.js](file:///c:/Users/weber/Desktop/HR/frontend/src/services/api.js) reads `VITE_API_URL` (defaulting to `/api` for Vite's dev proxy in `vite.config.js`), attaches `Authorization: Bearer <token>` from `localStorage`, and normalizes error responses.

---

## 3. Backend Modular Monolith Architecture

- **Express Configuration ([app.js](file:///c:/Users/weber/Desktop/HR/backend/src/app.js)):**
  - `app.set('trust proxy', 1)` ensures accurate client IP detection behind Render's reverse proxy for `express-rate-limit`.
  - `helmet()` hardens HTTP headers.
  - `cors()` validates origins against comma-separated `FRONTEND_URL` values with trailing-slash normalization.
  - `apiLimiter` (500 req / 15 min) protects `/api/*`; `aiLimiter` (40 req / min) protects AI-intensive endpoints (`/api/ai/policy-ask`, `/api/ai/radar/analyze`).
- **Route → Controller Separation:**
  - `/api/auth` → `authRoutes.js` → `authController.js`
  - `/api/tickets` → `ticketRoutes.js` → `ticketController.js`
  - `/api/ai` → `aiRoutes.js` → `aiController.js`
  - `/api/policies` → `policyRoutes.js` → `policyController.js`
  - `/api/admin` → `adminRoutes.js` → `adminController.js`
- **Error Handling ([errorHandler.js](file:///c:/Users/weber/Desktop/HR/backend/src/middleware/errorHandler.js)):** Centralizes Zod validation errors (`400`) and operational errors (`500` or custom status).

---

## 4. PostgreSQL, Prisma & Vector Similarity Architecture

- **ORM:** [db.js](file:///c:/Users/weber/Desktop/HR/backend/src/config/db.js) exports a singleton `PrismaClient` connected to `DATABASE_URL` (Neon PostgreSQL in production or local PostgreSQL).
- **Vector Storage:** `TicketEmbedding.vector` and `PolicyChunk.embedding` are stored as `Float[]` in PostgreSQL via [schema.prisma](file:///c:/Users/weber/Desktop/HR/backend/prisma/schema.prisma).
- **Similarity Computation:** [vectorStore.js](file:///c:/Users/weber/Desktop/HR/backend/src/ai/rag/vectorStore.js) and [duplicateEngine.js](file:///c:/Users/weber/Desktop/HR/backend/src/ai/engines/duplicateEngine.js) compute cosine similarity (`cosineSimilarity(vecA, vecB)`) scoped strictly to the tenant's `organizationId`. For policy retrieval, semantic similarity is combined with keyword overlap (`0.7 * sim + min(0.35, keywordHits * 0.08)`).

---

## 5. LLM Provider Fallback & Embedding Architecture

Implemented in [llmProvider.js](file:///c:/Users/weber/Desktop/HR/backend/src/ai/providers/llmProvider.js) and [embeddingProvider.js](file:///c:/Users/weber/Desktop/HR/backend/src/ai/providers/embeddingProvider.js):

```mermaid
flowchart TD
    Start["invokeLLMWithFallback()"] --> CheckGem{"GEMINI_API_KEY set?"}
    CheckGem -- Yes --> CallGem["ChatGoogleGenerativeAI (gemini-3.5-flash-lite)"]
    CallGem -- Success --> ReturnGem["Return provider: 'gemini'"]
    CallGem -- Error / Quota --> CheckGroq{"GROQ_API_KEY set?"}
    CheckGem -- No --> CheckGroq
    CheckGroq -- Yes --> CallGroq["ChatGroq (openai/gpt-oss-120b)"]
    CallGroq -- Success --> ReturnGroq["Return provider: 'groq', status: 'FALLBACK'"]
    CallGroq -- Error / Quota --> CheckDemo{"ENABLE_AI_DEMO_FALLBACK?"}
    CheckGroq -- No --> CheckDemo
    CheckDemo -- Yes --> ReturnDemo["Run demoResponder(), isDemoFallback: true"]
    CheckDemo -- No --> ThrowErr["Throw Error"]
```

- **Embeddings:** `embedText(text)` uses `GoogleGenerativeAIEmbeddings` (`gemini-embedding-001`) when `GEMINI_API_KEY` is valid and falls back to `deterministicEmbedding(text, 64)` (`workzen-semantic-hash-64`) if unavailable.

---

## 6. LangGraph.js Agentic Orchestration

[ticketWorkflow.js](file:///c:/Users/weber/Desktop/HR/backend/src/ai/workflows/ticketWorkflow.js) defines a compiled `StateGraph(TicketGraphState)` with five sequential nodes:

1. `smartTriageNode`: Classifies `category`, `priority`, `intent`, and `confidence`.
2. `duplicateCheckNode`: Generates ticket embedding, scans active org tickets (`threshold = 0.78`), and upserts `TicketEmbedding`.
3. `policyRagNode`: Retrieves top-3 `PolicyChunk` records with scores and metadata.
4. `resolutionCopilotNode`: Generates `aiSummary`, `suggestedReply`, and `requiresApproval` flag.
5. `humanApprovalGateNode`: Updates `Ticket` status (`DUPLICATE`, `AWAITING_APPROVAL`, or `IN_REVIEW`), creates an `AI_COPILOT` `TicketMessage`, and creates a `PENDING` `Approval` record when human review is required.

Every node writes an `AIExecution` audit record with `provider`, `model`, `status`, `latencyMs`, `inputSummary`, `outputData`, and `citations`.

---

## 7. Caching & Background Job Processing

- **Cache ([redis.js](file:///c:/Users/weber/Desktop/HR/backend/src/config/redis.js)):** Connects to `REDIS_URL` via `ioredis` when provided; otherwise transparently uses an in-memory `Map` with TTL expiration. Used by `askPolicyAssistant` (`policy-rag:<orgId>:<normalizedQuestion>`, 180s TTL).
- **Queue ([aiQueue.js](file:///c:/Users/weber/Desktop/HR/backend/src/queues/aiQueue.js)):** Initializes a BullMQ `Queue` and `Worker` (`workzen-ticket-ai`) when Redis is active; otherwise falls back to non-blocking `setImmediate(...)` execution. Tickets can also run synchronously via `runSyncAI: true` (default from UI modal) for immediate UI feedback.

---

## 8. Authentication, RBAC & Multi-Tenant Isolation

- **Authentication ([authController.js](file:///c:/Users/weber/Desktop/HR/backend/src/controllers/authController.js), [auth.js](file:///c:/Users/weber/Desktop/HR/backend/src/middleware/auth.js)):** Passwords hashed with `bcryptjs`; JWT signed with `JWT_SECRET` carrying `{ userId, role, organizationId }`. `authenticate` middleware verifies the token, loads the active `User` from PostgreSQL, and attaches `req.user`.
- **RBAC ([rbac.js](file:///c:/Users/weber/Desktop/HR/backend/src/middleware/rbac.js)):** `requireRole('HR', 'ADMIN')` and `requireRole('ADMIN')` restrict privileged endpoints.
- **Tenant Isolation:** All queries filter by `organizationId: req.user.organizationId`, and `EMPLOYEE` users are further restricted to `requesterId: req.user.id` on ticket reads.

---

## 9. Database ER Diagram

```mermaid
erDiagram
    Organization ||--o{ Department : has
    Organization ||--o{ User : employs
    Organization ||--o{ Ticket : owns
    Organization ||--o{ Policy : publishes
    Organization ||--o{ IssueCluster : detects
    Organization ||--o{ KnowledgeGap : tracks
    Organization ||--o{ Notification : sends
    Organization ||--o{ AuditLog : records

    Department ||--o{ User : contains
    Department ||--o{ Ticket : routes

    User ||--o{ Ticket : submits
    User ||--o{ TicketMessage : writes
    User ||--o{ Approval : reviews

    Ticket ||--o{ TicketMessage : has
    Ticket ||--o| TicketEmbedding : embeds
    Ticket ||--o{ Approval : requires
    Ticket ||--o{ AIExecution : logs
    Ticket ||--o{ Ticket : duplicates
    IssueCluster ||--o{ Ticket : groups

    Policy ||--o{ PolicyChunk : splits
```

---

## 10. Production Deployment Architecture (Render + Neon)

```mermaid
flowchart LR
    User["Browser"] -->|"HTTPS"| Static["Render Static Site (workzen-frontend)"]
    Static -->|"VITE_API_URL (/api/*)"| Web["Render Web Service (workzen-backend)"]
    Web -->|"SSL (DATABASE_URL)"| Neon[("Neon PostgreSQL")]
    Web -->|"HTTPS"| AI["Gemini / Groq APIs"]
```

Configured in [render.yaml](file:///c:/Users/weber/Desktop/HR/render.yaml):
- `workzen-backend`: Node web service (`npm install && npx prisma generate && npx prisma db push`, start `npm start`).
- `workzen-frontend`: Static site (`npm install && npm run build`, publish `dist`, SPA rewrite `/* -> /index.html`).
