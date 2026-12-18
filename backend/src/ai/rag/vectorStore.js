import { prisma } from '../../config/db.js';
import { embedText } from '../providers/embeddingProvider.js';

export function cosineSimilarity(vecA, vecB) {
  if (!vecA?.length || !vecB?.length) return 0;
  const len = Math.min(vecA.length, vecB.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export function chunkPolicyText(content) {
  const sections = content
    .split(/(?=Section \d+:|\n\n+)/g)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);
  if (sections.length === 0 && content.trim()) {
    return [content.trim()];
  }
  return sections;
}

export async function searchPolicyChunks(organizationId, query, topK = 3) {
  const { vector: queryVector } = await embedText(query);
  const chunks = await prisma.policyChunk.findMany({
    where: {
      policy: {
        organizationId,
        isActive: true,
      },
    },
    include: {
      policy: {
        select: { id: true, title: true, category: true, version: true },
      },
    },
  });

  const scored = chunks.map((chunk) => {
    const sim = cosineSimilarity(queryVector, chunk.embedding);
    // Boost exact keyword overlap for robust hybrid retrieval
    const qWords = query.toLowerCase().split(/\W+/).filter((w) => w.length > 3);
    const cLower = chunk.content.toLowerCase();
    const keywordHits = qWords.filter((w) => cLower.includes(w)).length;
    const hybridScore = Math.min(0.99, sim * 0.7 + Math.min(0.35, keywordHits * 0.08));
    return {
      ...chunk,
      score: Number(hybridScore.toFixed(3)),
    };
  });

  return scored.sort((a, b) => b.score - a.score).slice(0, topK);
}
