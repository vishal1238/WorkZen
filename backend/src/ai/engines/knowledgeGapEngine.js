import { prisma } from '../../config/db.js';

export async function recordKnowledgeGapIfLowConfidence(organizationId, question, topScore) {
  if (topScore >= 0.5) return null;

  const topic = question.length > 60 ? `${question.slice(0, 57)}...` : question;
  const existing = await prisma.knowledgeGap.findFirst({
    where: {
      organizationId,
      topic: { contains: topic.slice(0, 20), mode: 'insensitive' },
    },
  });

  if (existing) {
    return prisma.knowledgeGap.update({
      where: { id: existing.id },
      data: {
        askCount: existing.askCount + 1,
        avgConfidence: Number(((existing.avgConfidence + topScore) / 2).toFixed(2)),
        lastAskedAt: new Date(),
      },
    });
  }

  return prisma.knowledgeGap.create({
    data: {
      organizationId,
      topic,
      sampleQuestion: question,
      askCount: 1,
      avgConfidence: Number(topScore.toFixed(2)),
      status: 'OPEN',
    },
  });
}
