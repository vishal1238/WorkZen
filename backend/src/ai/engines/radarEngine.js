import { prisma } from '../../config/db.js';
import { invokeLLMWithFallback, extractJsonFromText } from '../providers/llmProvider.js';

export async function runIssueRadarAnalysis(organizationId) {
  const tickets = await prisma.ticket.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: {
      id: true,
      ticketNumber: true,
      title: true,
      description: true,
      category: true,
      priority: true,
      status: true,
      createdAt: true,
    },
  });

  // Group tickets by category to detect emerging clusters
  const byCategory = tickets.reduce((acc, t) => {
    acc[t.category] = acc[t.category] || [];
    acc[t.category].push(t);
    return acc;
  }, {});

  const systemPrompt = `You are WorkZen AI Issue Radar, an organizational intelligence engine.
Analyze grouped employee HR tickets and identify emerging systemic problems, root causes, and preventive actions.
Return JSON: { "clusters": [ { "title": string, "category": string, "severity": "LOW"|"MEDIUM"|"HIGH"|"CRITICAL", "trendDelta": number, "rootCause": string, "preventiveAction": string, "evidenceSummary": string, "ticketIds": string[] } ] }`;

  const userPrompt = `Tickets grouped by category:\n${JSON.stringify(byCategory, null, 2)}`;

  const llmRes = await invokeLLMWithFallback({
    systemPrompt,
    userPrompt,
    demoResponder: () => {
      const clusters = Object.entries(byCategory).map(([category, list]) => ({
        title:
          category === 'Payroll'
            ? 'Q4 On-Call & Overtime Payroll Sync Delays'
            : category === 'Remote Work'
              ? 'Home Office Stipend Reimbursement Confusion'
              : `${category} Recurring Service Friction`,
        category,
        severity: list.length >= 2 ? 'HIGH' : 'MEDIUM',
        trendDelta: list.length >= 2 ? 48.5 : 14.0,
        rootCause: `Detected ${list.length} related ${category} requests citing workflow or policy ambiguity.`,
        preventiveAction: `Publish a proactive ${category} FAQ update and automate pre-check validation.`,
        evidenceSummary: `${list.length} active/recent tickets (${list.map((t) => t.ticketNumber).join(', ')}).`,
        ticketIds: list.map((t) => t.id),
      }));
      return JSON.stringify({ clusters });
    },
  });

  const parsed = extractJsonFromText(llmRes.text);
  const existingClusters = await prisma.issueCluster.findMany({
    where: { organizationId },
    include: {
      tickets: {
        select: { id: true, ticketNumber: true, title: true, status: true, priority: true },
      },
    },
    orderBy: { trendDelta: 'desc' },
  });

  return {
    clusters: existingClusters,
    aiAnalysis: parsed?.clusters || [],
    provider: llmRes.provider,
    model: llmRes.model,
    isDemoFallback: llmRes.isDemoFallback,
  };
}
