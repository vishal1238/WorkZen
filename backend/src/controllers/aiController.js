import { z } from 'zod';
import { prisma } from '../config/db.js';
import { cacheGet, cacheSet } from '../config/redis.js';
import { searchPolicyChunks } from '../ai/rag/vectorStore.js';
import { invokeLLMWithFallback } from '../ai/providers/llmProvider.js';
import { runIssueRadarAnalysis } from '../ai/engines/radarEngine.js';
import { recordKnowledgeGapIfLowConfidence } from '../ai/engines/knowledgeGapEngine.js';

const askSchema = z.object({
  question: z.string().min(3),
});

export async function askPolicyAssistant(req, res, next) {
  try {
    const { question } = askSchema.parse(req.body);
    const cacheKey = `policy-rag:${req.user.organizationId}:${question.toLowerCase().trim()}`;
    const cached = await cacheGet(cacheKey);
    if (cached) {
      return res.json({ ...cached, cached: true });
    }

    const chunks = await searchPolicyChunks(req.user.organizationId, question, 3);
    const topScore = chunks[0]?.score || 0;
    const knowledgeGap = await recordKnowledgeGapIfLowConfidence(
      req.user.organizationId,
      question,
      topScore
    );

    const contextText = chunks
      .map((c, idx) => `[Source ${idx + 1}: ${c.policy.title} v${c.policy.version}]\n${c.content}`)
      .join('\n\n');

    const llmRes = await invokeLLMWithFallback({
      systemPrompt: `You are WorkZen Policy Assistant. Answer the employee's question strictly using the provided HR policy excerpts. Cite policy titles clearly. If the policies do not cover the question, state that clearly.`,
      userPrompt: `Question: ${question}\n\nPolicy Context:\n${contextText}`,
      demoResponder: () => {
        if (topScore < 0.42 || chunks.length === 0) {
          return `I searched our active HR policies, but couldn't find an explicit section covering "${question}". I have logged this as a Policy Knowledge Gap for HR so they can publish clear guidance—or you can submit a request to People Operations.`;
        }
        const top = chunks[0];
        return `According to **${top.policy.title} (v${top.policy.version})**:\n\n${top.content}\n\nIf you need a specific exception or personalized assistance, feel free to open a WorkZen request and HR will review it.`;
      },
    });

    const citations = chunks
      .filter((c) => c.score >= 0.3)
      .map((c) => ({
        policyId: c.policy.id,
        title: c.policy.title,
        category: c.policy.category,
        version: c.policy.version,
        excerpt: c.content,
        score: c.score,
      }));

    const payload = {
      answer: llmRes.text,
      citations,
      confidence: topScore,
      knowledgeGapDetected: Boolean(knowledgeGap),
      provider: llmRes.provider,
      model: llmRes.model,
      isDemoFallback: llmRes.isDemoFallback,
      cached: false,
    };

    await cacheSet(cacheKey, payload, 180);
    res.json(payload);
  } catch (err) {
    next(err);
  }
}

export async function getIssueRadar(req, res, next) {
  try {
    const clusters = await prisma.issueCluster.findMany({
      where: { organizationId: req.user.organizationId },
      include: {
        tickets: {
          select: {
            id: true,
            ticketNumber: true,
            title: true,
            status: true,
            priority: true,
            createdAt: true,
          },
        },
      },
      orderBy: { trendDelta: 'desc' },
    });
    res.json({ clusters });
  } catch (err) {
    next(err);
  }
}

export async function analyzeIssueRadar(req, res, next) {
  try {
    const result = await runIssueRadarAnalysis(req.user.organizationId);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getImpactDashboard(req, res, next) {
  try {
    const orgId = req.user.organizationId;
    const [tickets, clusters, knowledgeGaps, aiExecutions] = await Promise.all([
      prisma.ticket.findMany({ where: { organizationId: orgId } }),
      prisma.issueCluster.findMany({ where: { organizationId: orgId } }),
      prisma.knowledgeGap.findMany({ where: { organizationId: orgId }, orderBy: { askCount: 'desc' } }),
      prisma.aIExecution.findMany({
        where: { ticket: { organizationId: orgId } },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    const totalTickets = tickets.length;
    const resolvedTickets = tickets.filter((t) => t.status === 'RESOLVED').length;
    const duplicatesAvoided = tickets.filter((t) => t.isDuplicate).length;
    const awaitingApproval = tickets.filter((t) => t.status === 'AWAITING_APPROVAL').length;
    const totalMinutesSaved = tickets.reduce((acc, t) => acc + (t.estimatedMinutesSaved || 20), 0);
    const hoursSaved = Number((totalMinutesSaved / 60).toFixed(1));

    // Category distribution for Recharts
    const categoryMap = tickets.reduce((acc, t) => {
      acc[t.category] = (acc[t.category] || 0) + 1;
      return acc;
    }, {});
    const categoryBreakdown = Object.entries(categoryMap).map(([name, count]) => ({ name, count }));

    // Proactive alerts
    const proactiveAlerts = clusters
      .filter((c) => c.trendDelta >= 25 || c.severity === 'CRITICAL' || c.severity === 'HIGH')
      .map((c) => ({
        id: c.id,
        title: c.title,
        severity: c.severity,
        trendDelta: c.trendDelta,
        message: `${c.category} requests spiked +${c.trendDelta}% — ${c.rootCause}`,
      }));

    res.json({
      metrics: {
        totalTickets,
        resolvedTickets,
        duplicatesAvoided,
        awaitingApproval,
        hoursSaved,
        avgResolutionHours: 4.2,
        activeClusters: clusters.length,
        openKnowledgeGaps: knowledgeGaps.filter((k) => k.status === 'OPEN').length,
      },
      categoryBreakdown,
      proactiveAlerts,
      knowledgeGaps,
      recentExecutions: aiExecutions,
    });
  } catch (err) {
    next(err);
  }
}

export async function getKnowledgeGaps(req, res, next) {
  try {
    const gaps = await prisma.knowledgeGap.findMany({
      where: { organizationId: req.user.organizationId },
      orderBy: { askCount: 'desc' },
    });
    res.json({ gaps });
  } catch (err) {
    next(err);
  }
}
