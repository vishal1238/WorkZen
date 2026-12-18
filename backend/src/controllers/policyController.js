import { z } from 'zod';
import { prisma } from '../config/db.js';
import { chunkPolicyText } from '../ai/rag/vectorStore.js';
import { embedText } from '../ai/providers/embeddingProvider.js';

const createPolicySchema = z.object({
  title: z.string().min(3),
  category: z.string().min(2),
  version: z.string().default('1.0'),
  summary: z.string().optional(),
  content: z.string().min(20),
});

export async function listPolicies(req, res, next) {
  try {
    const policies = await prisma.policy.findMany({
      where: { organizationId: req.user.organizationId },
      include: { _count: { select: { chunks: true } } },
      orderBy: { updatedAt: 'desc' },
    });
    res.json({ policies });
  } catch (err) {
    next(err);
  }
}

export async function createPolicy(req, res, next) {
  try {
    const data = createPolicySchema.parse(req.body);
    const policy = await prisma.policy.create({
      data: {
        organizationId: req.user.organizationId,
        title: data.title,
        category: data.category,
        version: data.version,
        summary: data.summary || data.content.slice(0, 140),
        content: data.content,
        uploadedBy: req.user.fullName,
      },
    });

    const chunks = chunkPolicyText(data.content);
    for (let i = 0; i < chunks.length; i++) {
      const { vector, model } = await embedText(chunks[i]);
      await prisma.policyChunk.create({
        data: {
          policyId: policy.id,
          chunkIndex: i,
          content: chunks[i],
          tokenCount: Math.ceil(chunks[i].split(/\s+/).length * 1.3),
          embedding: vector,
          model,
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        organizationId: req.user.organizationId,
        userId: req.user.id,
        action: 'POLICY_UPLOADED',
        resource: 'Policy',
        resourceId: policy.id,
        details: { title: policy.title, chunks: chunks.length },
      },
    });

    res.status(201).json({ policy, chunkCount: chunks.length });
  } catch (err) {
    next(err);
  }
}

export async function deletePolicy(req, res, next) {
  try {
    const policy = await prisma.policy.findFirst({
      where: { id: req.params.id, organizationId: req.user.organizationId },
    });
    if (!policy) return res.status(404).json({ error: 'Policy not found' });

    await prisma.policy.delete({ where: { id: policy.id } });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
}
