import { prisma } from '../../config/db.js';
import { embedText } from '../providers/embeddingProvider.js';
import { cosineSimilarity } from '../rag/vectorStore.js';

export async function detectSemanticDuplicate(organizationId, title, description, excludeTicketId = null) {
  const combined = `${title} ${description}`;
  const { vector } = await embedText(combined);

  const existing = await prisma.ticketEmbedding.findMany({
    where: {
      ticket: {
        organizationId,
        ...(excludeTicketId ? { id: { not: excludeTicketId } } : {}),
      },
    },
    include: {
      ticket: {
        select: {
          id: true,
          ticketNumber: true,
          title: true,
          status: true,
          category: true,
        },
      },
    },
  });

  let bestMatch = null;
  let bestScore = 0;

  for (const item of existing) {
    const sim = cosineSimilarity(vector, item.vector);
    if (sim > bestScore) {
      bestScore = sim;
      bestMatch = item.ticket;
    }
  }

  const threshold = 0.78;
  return {
    vector,
    isDuplicate: bestScore >= threshold && bestMatch !== null,
    similarityScore: Number(bestScore.toFixed(3)),
    duplicateOf: bestScore >= threshold ? bestMatch : null,
  };
}
