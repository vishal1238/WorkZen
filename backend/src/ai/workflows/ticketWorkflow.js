import { StateGraph, Annotation } from '@langchain/langgraph';
import { prisma } from '../../config/db.js';
import { invokeLLMWithFallback, extractJsonFromText } from '../providers/llmProvider.js';
import { searchPolicyChunks } from '../rag/vectorStore.js';
import { detectSemanticDuplicate } from '../engines/duplicateEngine.js';

const TicketGraphState = Annotation.Root({
  ticketId: Annotation({ reducer: (_, b) => b }),
  organizationId: Annotation({ reducer: (_, b) => b }),
  title: Annotation({ reducer: (_, b) => b }),
  description: Annotation({ reducer: (_, b) => b }),
  category: Annotation({ reducer: (_, b) => b, default: () => 'General HR' }),
  priority: Annotation({ reducer: (_, b) => b, default: () => 'MEDIUM' }),
  intent: Annotation({ reducer: (_, b) => b, default: () => 'GENERAL_INQUIRY' }),
  confidence: Annotation({ reducer: (_, b) => b, default: () => 0.85 }),
  isDuplicate: Annotation({ reducer: (_, b) => b, default: () => false }),
  duplicateOfId: Annotation({ reducer: (_, b) => b, default: () => null }),
  duplicateScore: Annotation({ reducer: (_, b) => b, default: () => 0 }),
  citations: Annotation({ reducer: (_, b) => b, default: () => [] }),
  suggestedReply: Annotation({ reducer: (_, b) => b, default: () => '' }),
  aiSummary: Annotation({ reducer: (_, b) => b, default: () => '' }),
  requiresApproval: Annotation({ reducer: (_, b) => b, default: () => false }),
});

async function logExecution(ticketId, stepName, provider, model, status, latencyMs, inputSummary, outputData, citations = null) {
  await prisma.aIExecution.create({
    data: {
      ticketId,
      workflowName: 'TicketResolutionGraph',
      stepName,
      provider,
      model,
      status,
      latencyMs,
      inputSummary,
      outputData,
      citations,
    },
  });
}

// Node 1: Smart Triage
async function smartTriageNode(state) {
  const start = Date.now();
  const res = await invokeLLMWithFallback({
    systemPrompt: `You are WorkZen Smart Triage. Classify the HR request into JSON:
{ "category": "Payroll"|"Remote Work"|"Leave & PTO"|"Benefits"|"IT & Access"|"Workplace & Conduct"|"General HR", "priority": "LOW"|"MEDIUM"|"HIGH"|"URGENT", "intent": string, "confidence": number }`,
    userPrompt: `Title: ${state.title}\nDescription: ${state.description}`,
    demoResponder: () => {
      const text = `${state.title} ${state.description}`.toLowerCase();
      let category = 'General HR';
      let priority = 'MEDIUM';
      let intent = 'GENERAL_INQUIRY';
      if (text.includes('remote') || text.includes('desk') || text.includes('wfh') || text.includes('home office')) {
        category = 'Remote Work';
        intent = 'STIPEND_REIMBURSEMENT';
      } else if (text.includes('pay') || text.includes('stipend') || text.includes('salary') || text.includes('overtime')) {
        category = 'Payroll';
        priority = 'HIGH';
        intent = 'PAYROLL_DISCREPANCY';
      } else if (text.includes('leave') || text.includes('pto') || text.includes('parental')) {
        category = 'Leave & PTO';
        intent = 'LEAVE_INQUIRY';
      } else if (text.includes('okta') || text.includes('vpn') || text.includes('laptop') || text.includes('access')) {
        category = 'IT & Access';
        priority = 'HIGH';
        intent = 'ACCESS_PROVISIONING';
      } else if (text.includes('benefit') || text.includes('health') || text.includes('401k')) {
        category = 'Benefits';
        intent = 'BENEFITS_INQUIRY';
      }
      return JSON.stringify({ category, priority, intent, confidence: 0.91 });
    },
  });

  const parsed = extractJsonFromText(res.text) || {};
  const category = parsed.category || 'General HR';
  const priority = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(parsed.priority) ? parsed.priority : 'MEDIUM';
  const intent = parsed.intent || 'GENERAL_INQUIRY';
  const confidence = Number(parsed.confidence || 0.88);

  await logExecution(
    state.ticketId,
    'SmartTriageNode',
    res.provider,
    res.model,
    res.status,
    Date.now() - start,
    'Classify category, priority, intent & confidence',
    { category, priority, intent, confidence }
  );

  return { category, priority, intent, confidence };
}

// Node 2: Semantic Duplicate Detection
async function duplicateCheckNode(state) {
  const start = Date.now();
  const dup = await detectSemanticDuplicate(
    state.organizationId,
    state.title,
    state.description,
    state.ticketId
  );

  await prisma.ticketEmbedding.upsert({
    where: { ticketId: state.ticketId },
    create: {
      ticketId: state.ticketId,
      model: 'text-embedding-004',
      dimensions: dup.vector.length,
      vector: dup.vector,
    },
    update: {
      vector: dup.vector,
      dimensions: dup.vector.length,
    },
  });

  await logExecution(
    state.ticketId,
    'SemanticDuplicateNode',
    'gemini',
    'text-embedding-004',
    'SUCCESS',
    Date.now() - start,
    'Cosine similarity scan against active organization tickets',
    {
      isDuplicate: dup.isDuplicate,
      similarityScore: dup.similarityScore,
      duplicateOf: dup.duplicateOf?.ticketNumber || null,
    }
  );

  return {
    isDuplicate: dup.isDuplicate,
    duplicateOfId: dup.duplicateOf?.id || null,
    duplicateScore: dup.similarityScore,
  };
}

// Node 3: Policy RAG Retrieval
async function policyRagNode(state) {
  const start = Date.now();
  const chunks = await searchPolicyChunks(state.organizationId, `${state.title} ${state.description}`, 3);
  const citations = chunks.map((c) => ({
    policy: c.policy.title,
    category: c.policy.category,
    version: c.policy.version,
    excerpt: c.content.slice(0, 180),
    score: c.score,
  }));

  await logExecution(
    state.ticketId,
    'PolicyRAGNode',
    'workzen-rag',
    'hybrid-cosine-v1',
    'SUCCESS',
    Date.now() - start,
    'Retrieve top HR policy chunks with source citations',
    { matchedChunks: citations.length },
    citations
  );

  return { citations };
}

// Node 4: Resolution Copilot
async function resolutionCopilotNode(state) {
  const start = Date.now();
  const policyContext = state.citations
    .map((c, idx) => `[${idx + 1}] ${c.policy} (v${c.version}): ${c.excerpt}`)
    .join('\n');

  const res = await invokeLLMWithFallback({
    systemPrompt: `You are WorkZen Resolution Copilot. Draft a concise, empathetic HR resolution reply citing the provided policies, and a 1-sentence internal summary. Return JSON: { "summary": string, "suggestedReply": string, "requiresApproval": boolean }`,
    userPrompt: `Ticket: ${state.title}\nDescription: ${state.description}\nCategory: ${state.category}\nDuplicate: ${state.isDuplicate}\nPolicies:\n${policyContext}`,
    demoResponder: () => {
      const topPolicy = state.citations[0]?.policy || 'Company HR Handbook';
      const requiresApproval = state.category === 'Payroll' || state.priority === 'HIGH' || state.priority === 'URGENT';
      return JSON.stringify({
        summary: `AI categorized as ${state.category} (${state.priority}). Matched "${topPolicy}".`,
        suggestedReply: `Thank you for reaching out regarding "${state.title}". Based on our ${topPolicy}, our People Operations team is reviewing your request and will ensure it is resolved promptly.${state.isDuplicate ? ' Note: We also linked this to a related active inquiry for faster batch resolution.' : ''}`,
        requiresApproval,
      });
    },
  });

  const parsed = extractJsonFromText(res.text) || {};
  const aiSummary = parsed.summary || `Classified as ${state.category} (${state.priority}).`;
  const suggestedReply =
    parsed.suggestedReply ||
    `Thank you for contacting HR regarding "${state.title}". We are reviewing your request against our company policies.`;
  const requiresApproval =
    typeof parsed.requiresApproval === 'boolean'
      ? parsed.requiresApproval
      : state.category === 'Payroll' || state.priority === 'HIGH';

  await logExecution(
    state.ticketId,
    'ResolutionCopilotNode',
    res.provider,
    res.model,
    res.status,
    Date.now() - start,
    'Generate policy-grounded resolution draft',
    { requiresApproval, isDemoFallback: res.isDemoFallback },
    state.citations
  );

  return { aiSummary, suggestedReply, requiresApproval };
}

// Node 5: Human Approval Gate & Persistence
async function humanApprovalGateNode(state) {
  const start = Date.now();
  const nextStatus = state.isDuplicate
    ? 'DUPLICATE'
    : state.requiresApproval
      ? 'AWAITING_APPROVAL'
      : 'IN_REVIEW';

  await prisma.ticket.update({
    where: { id: state.ticketId },
    data: {
      category: state.category,
      priority: state.priority,
      intent: state.intent,
      aiConfidence: state.confidence,
      aiSummary: state.aiSummary,
      aiSuggestedReply: state.suggestedReply,
      isDuplicate: state.isDuplicate,
      duplicateOfId: state.duplicateOfId,
      duplicateScore: state.duplicateScore,
      status: nextStatus,
    },
  });

  await prisma.ticketMessage.create({
    data: {
      ticketId: state.ticketId,
      senderRole: 'AI_COPILOT',
      content: `${state.aiSummary} Suggested reply prepared for HR review.`,
      citations: state.citations,
    },
  });

  if (state.requiresApproval && !state.isDuplicate) {
    await prisma.approval.create({
      data: {
        ticketId: state.ticketId,
        proposedAction: `Approve AI-drafted ${state.category} resolution`,
        proposedReply: state.suggestedReply,
        policyReferences: state.citations,
        status: 'PENDING',
      },
    });
  }

  await logExecution(
    state.ticketId,
    'HumanApprovalGate',
    'langgraph',
    'human-in-the-loop',
    'SUCCESS',
    Date.now() - start,
    'Persist triage & route to HR approval if sensitive',
    { finalStatus: nextStatus, requiresApproval: state.requiresApproval }
  );

  return {};
}

const workflow = new StateGraph(TicketGraphState)
  .addNode('smartTriage', smartTriageNode)
  .addNode('duplicateCheck', duplicateCheckNode)
  .addNode('policyRag', policyRagNode)
  .addNode('resolutionCopilot', resolutionCopilotNode)
  .addNode('humanApprovalGate', humanApprovalGateNode)
  .addEdge('__start__', 'smartTriage')
  .addEdge('smartTriage', 'duplicateCheck')
  .addEdge('duplicateCheck', 'policyRag')
  .addEdge('policyRag', 'resolutionCopilot')
  .addEdge('resolutionCopilot', 'humanApprovalGate')
  .addEdge('humanApprovalGate', '__end__');

const compiledTicketWorkflow = workflow.compile();

export async function runTicketWorkflow(ticket) {
  return compiledTicketWorkflow.invoke({
    ticketId: ticket.id,
    organizationId: ticket.organizationId,
    title: ticket.title,
    description: ticket.description,
  });
}
