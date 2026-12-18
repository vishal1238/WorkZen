# WorkZen — Application Workflows

This document details all 12 core workflows implemented in **WorkZen**, mapping each step to exact files, endpoints, AI decision points, database operations, and failure handling.

---

## 1. User Registration and Authentication

- **Input:** `email`, `password` (and `fullName`, optional `organizationSlug`, `jobTitle` for registration).
- **Components:** `LoginPage.jsx` → `api.js` → `authRoutes.js` → `authController.js` → `auth.js`.
- **Database:** Queries/creates `User`, verifies `bcryptjs` hash, records `USER_LOGIN` in `AuditLog`.
- **Failure Handling:** Returns `400` on Zod validation failure, `401` on bad credentials, `409` if email exists.
- **Output:** Signed JWT (`token`) + sanitized `user` object stored in `AuthContext`.

```mermaid
flowchart LR
    A["LoginPage.jsx"] --> B["POST /api/auth/login or /register"]
    B --> C["Zod Validation & bcryptjs Check"]
    C --> D["Sign JWT (userId, role, organizationId)"]
    D --> E["Write AuditLog"]
    E --> F["Return token + user -> Route by Role"]
```

---

## 2. Employee Request Submission

- **Input:** `title` (min 4 chars), `description` (min 10 chars), optional `category`, `priority`, `runSyncAI`.
- **Components:** `NewTicketModal.jsx` → `POST /api/tickets` → `ticketController.createTicket`.
- **Database:** Creates `Ticket` (`WZ-1041+`) and initial `TicketMessage` (`senderRole: req.user.role`).
- **Decision Point:** If `runSyncAI !== false`, awaits `runTicketWorkflow(ticket)` directly; otherwise dispatches to `enqueueTicketAI(ticket)` (BullMQ or `setImmediate`).
- **Output:** `201 Created` with AI-enriched `ticket` including `aiExecutions`, `approvals`, and `messages`.

---

## 3. AI Classification and Priority Detection

- **Input:** `title` and `description` inside `smartTriageNode` ([ticketWorkflow.js](file:///c:/Users/weber/Desktop/HR/backend/src/ai/workflows/ticketWorkflow.js)).
- **AI Decision:** `invokeLLMWithFallback` classifies `category` (`Payroll`, `Remote Work`, `Leave & PTO`, `Benefits`, `IT & Access`, `Workplace & Conduct`, `General HR`), `priority` (`LOW`–`URGENT`), `intent`, and `confidence`.
- **Failure Handling:** If primary/fallback LLMs fail, Demo Fallback classifies deterministically by keyword priority (`Remote Work` checked before `Payroll` so home-office desk requests are not misrouted).
- **Database:** Logs `SmartTriageNode` to `AIExecution`.

---

## 4. Semantic Duplicate Detection

- **Input:** Combined `title + description` in `duplicateCheckNode` → [duplicateEngine.js](file:///c:/Users/weber/Desktop/HR/backend/src/ai/engines/duplicateEngine.js).
- **Processing:** Generates embedding via `embedText()`, loads `TicketEmbedding` rows for the same `organizationId`, and computes cosine similarity.
- **Decision Point:** If `bestScore >= 0.78`, marks `isDuplicate = true`, `duplicateOfId = bestMatch.id`, `duplicateScore = bestScore`.
- **Database:** Upserts `TicketEmbedding` and logs `SemanticDuplicateNode` to `AIExecution`.

---

## 5. RAG Document Ingestion and Policy Retrieval

- **Ingestion (`POST /api/policies`):** [policyController.js](file:///c:/Users/weber/Desktop/HR/backend/src/controllers/policyController.js) creates `Policy`, splits text via `chunkPolicyText()`, embeds each chunk with `embedText()`, stores `PolicyChunk` rows, and logs `POLICY_UPLOADED` in `AuditLog`.
- **Retrieval (`POST /api/ai/policy-ask` & `policyRagNode`):** [vectorStore.js](file:///c:/Users/weber/Desktop/HR/backend/src/ai/rag/vectorStore.js) embeds the query, scores all active org `PolicyChunk` rows (`0.7 * cosineSim + keywordBoost`), and returns top-3 chunks.
- **Knowledge Gap Hook:** `recordKnowledgeGapIfLowConfidence()` logs/increments `KnowledgeGap` when `topScore < 0.5`.

```mermaid
flowchart TD
    Q["Employee Question"] --> Cache{"Redis / Memory Cache Hit?"}
    Cache -- Yes --> ReturnCached["Return Cached Answer"]
    Cache -- No --> Search["searchPolicyChunks() (Hybrid Vector + Keyword)"]
    Search --> Gap{"topScore < 0.5?"}
    Gap -- Yes --> LogGap["Upsert KnowledgeGap"]
    Gap -- No --> LLM["invokeLLMWithFallback() with Citations"]
    LogGap --> LLM
    LLM --> SaveCache["cacheSet(180s) & Return Answer + Citations"]
```

---

## 6. AI-Powered Resolution Recommendations

- **Initial Draft (`resolutionCopilotNode`):** Uses matched policy citations + ticket details to produce `aiSummary`, `suggestedReply`, and `requiresApproval`.
- **Follow-up Copilot (`POST /api/tickets/:id/ai-suggest`):** `suggestFollowupReply` in [ticketController.js](file:///c:/Users/weber/Desktop/HR/backend/src/controllers/ticketController.js) reads the full `TicketMessage` history and top-2 policy chunks to draft a fresh, non-repetitive follow-up reply when HR clicks **AI Suggest Follow-up** in `HRWorkspace.jsx`.

---

## 7. AI Issue Radar and Recurring Issue Clustering

- **Input:** Request to `GET /api/ai/radar` (initial load) or `POST /api/ai/radar/analyze` (live scan).
- **Components:** `IssueRadarPage.jsx` + `IssueRadarViz.jsx` ↔ `aiController.js` ↔ [radarEngine.js](file:///c:/Users/weber/Desktop/HR/backend/src/ai/engines/radarEngine.js).
- **Processing:** Fetches persisted `IssueCluster` records (with linked `Ticket` summaries); on live scan, fetches up to 50 recent org tickets, groups by `category`, and invokes `invokeLLMWithFallback` to analyze emerging patterns.
- **Output:** Interactive radar nodes with severity badges, trend deltas, and linked evidence tickets.

---

## 8. Potential Root-Cause Identification

- **Processing:** `radarEngine.js` prompts the LLM to synthesize grouped ticket descriptions into `rootCause` hypotheses, `preventiveAction` recommendations, and `evidenceSummary`.
- **Failure Handling:** Demo Fallback generates structured category-level root-cause and preventive-action summaries referencing exact ticket numbers.

---

## 9. Human-in-the-Loop Approval

- **Decision Point:** In `humanApprovalGateNode`, if `requiresApproval` is true (e.g., `Payroll`, `HIGH`/`URGENT`) and the ticket is not a duplicate, status is set to `AWAITING_APPROVAL` and a `PENDING` `Approval` row is created.
- **HR Action:** In `HRWorkspace.jsx`, HR/Admin reviews or edits the AI reply and clicks **Approve & Send Resolution** (`POST /api/tickets/:id/approve`).

```mermaid
flowchart LR
    Gate["humanApprovalGateNode"] --> Check{"Duplicate or Sensitive?"}
    Check -- Duplicate --> Dup["Status: DUPLICATE"]
    Check -- Sensitive --> Wait["Status: AWAITING_APPROVAL + Create Approval (PENDING)"]
    Check -- Standard --> Review["Status: IN_REVIEW"]
    Wait --> HR["HR Reviews & Edits Reply in HRWorkspace"]
    HR --> Approve["POST /api/tickets/:id/approve -> RESOLVED"]
```

---

## 10. Request Resolution and Notifications

- **Processing (`approveTicketResolution`):** Updates `Approval` (`APPROVED`/`REJECTED`, `reviewerId`, `decidedAt`), sets `Ticket.status = 'RESOLVED'` and `resolvedAt`, appends an `HR` `TicketMessage`, creates a `Notification` for `ticket.requesterId`, and records `APPROVAL_APPROVED` in `AuditLog`.
- **UI:** Employee sees the `Notification` in `AppShell.jsx` and the HR resolution in `EmployeeDashboard.jsx`.

---

## 11. Analytics and Report Generation

- **Input:** `GET /api/ai/impact` (`HR` or `ADMIN`).
- **Components:** `ImpactDashboardPage.jsx` (Recharts `BarChart`) ↔ `aiController.getImpactDashboard`.
- **Database Aggregation:** Aggregates `Ticket` counts, `RESOLVED` count, `isDuplicate` count, `estimatedMinutesSaved` → `hoursSaved`, category breakdown, `IssueCluster` proactive alerts (`trendDelta >= 25` or `HIGH`/`CRITICAL`), `KnowledgeGap` table, and recent `AIExecution` records.

---

## 12. Complete End-to-End Agentic AI Workflow

```mermaid
flowchart TD
    S["1. Employee Submits Ticket (POST /api/tickets)"] --> N1["2. SmartTriageNode: Category, Priority, Intent"]
    N1 --> N2["3. SemanticDuplicateNode: Embed & Cosine Scan"]
    N2 --> N3["4. PolicyRAGNode: Top-3 Policy Chunks"]
    N3 --> N4["5. ResolutionCopilotNode: Summary & Draft Reply"]
    N4 --> N5["6. HumanApprovalGate: Persist Status & Pending Approval"]
    N5 --> HR["7. HR Reviews AI Decision Timeline & Approves"]
    HR --> End["8. Ticket RESOLVED + Employee Notified + Audit Logged"]
```

### Realistic End-to-End Example Walkthrough

1. **Submission:** Employee **Cameron Williamson** submits via `NewTicketModal.jsx`:
   - *Title:* `"Standing desk reimbursement rejected in Expensify"`
   - *Description:* `"I bought an ergonomic standing desk for $550 under the $1,000 home office stipend, but Expensify rejected my claim. Which category code should I use?"`
2. **Persistence:** `ticketController.createTicket` assigns `WZ-1048`, creates the `Ticket` and initial `TicketMessage`, and invokes `runTicketWorkflow`.
3. **SmartTriageNode:** Classifies `category: "Remote Work"`, `intent: "STIPEND_REIMBURSEMENT"`, `priority: "MEDIUM"`, `confidence: 0.91`, logging execution latency and provider to `AIExecution`.
4. **SemanticDuplicateNode:** Computes embedding and compares against existing `TicketEmbedding` rows; if similarity `< 0.78`, `isDuplicate: false`.
5. **PolicyRAGNode:** Retrieves `Hybrid & Remote Work Policy 2026 (v2.4)` Section 2 (`$1,000 ergonomic equipment stipend`).
6. **ResolutionCopilotNode:** Drafts an empathetic reply referencing the policy and sets `aiSummary`.
7. **HumanApprovalGate:** Routes ticket to `IN_REVIEW` (or `AWAITING_APPROVAL` if high-priority), posts the `AI_COPILOT` message, and logs the final `AIExecution` step.
8. **HR Resolution:** HR Partner **Elena Rostova** opens `WZ-1048` in `HRWorkspace.jsx`, inspects the **AI Decision Timeline**, refines the draft (or uses **AI Suggest Follow-up**), and clicks **Approve & Send Resolution**—resolving `WZ-1048`, notifying Cameron, and updating Impact metrics.
