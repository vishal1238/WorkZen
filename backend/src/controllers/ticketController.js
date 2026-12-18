import { z } from 'zod';
import { prisma } from '../config/db.js';
import { enqueueTicketAI } from '../queues/aiQueue.js';
import { runTicketWorkflow } from '../ai/workflows/ticketWorkflow.js';
import { searchPolicyChunks } from '../ai/rag/vectorStore.js';
import { invokeLLMWithFallback } from '../ai/providers/llmProvider.js';

const createTicketSchema = z.object({
  title: z.string().min(4),
  description: z.string().min(10),
  category: z.string().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  runSyncAI: z.boolean().optional(),
});

const messageSchema = z.object({
  content: z.string().min(1),
  isInternal: z.boolean().optional(),
});

const approvalSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  editedReply: z.string().optional(),
  reviewerNotes: z.string().optional(),
});

export async function listTickets(req, res, next) {
  try {
    const { status, search, category } = req.query;
    const where = {
      organizationId: req.user.organizationId,
      ...(req.user.role === 'EMPLOYEE' ? { requesterId: req.user.id } : {}),
      ...(status && status !== 'ALL' ? { status } : {}),
      ...(category && category !== 'ALL' ? { category } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
              { ticketNumber: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const tickets = await prisma.ticket.findMany({
      where,
      include: {
        requester: {
          select: { id: true, fullName: true, email: true, jobTitle: true, location: true, avatarUrl: true },
        },
        department: { select: { id: true, name: true, code: true } },
        duplicateOf: { select: { id: true, ticketNumber: true, title: true } },
        issueCluster: { select: { id: true, title: true, severity: true } },
        approvals: { orderBy: { createdAt: 'desc' }, take: 1 },
        _count: { select: { messages: true, aiExecutions: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ tickets });
  } catch (err) {
    next(err);
  }
}

export async function getTicketById(req, res, next) {
  try {
    const ticket = await prisma.ticket.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.user.organizationId,
        ...(req.user.role === 'EMPLOYEE' ? { requesterId: req.user.id } : {}),
      },
      include: {
        requester: {
          select: { id: true, fullName: true, email: true, jobTitle: true, location: true, avatarUrl: true },
        },
        assignee: { select: { id: true, fullName: true, email: true } },
        department: { select: { id: true, name: true, code: true } },
        duplicateOf: { select: { id: true, ticketNumber: true, title: true, status: true } },
        issueCluster: true,
        messages: {
          include: { sender: { select: { id: true, fullName: true, role: true, avatarUrl: true } } },
          orderBy: { createdAt: 'asc' },
        },
        aiExecutions: { orderBy: { createdAt: 'asc' } },
        approvals: {
          include: { reviewer: { select: { id: true, fullName: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!ticket) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    res.json({ ticket });
  } catch (err) {
    next(err);
  }
}

export async function createTicket(req, res, next) {
  try {
    const data = createTicketSchema.parse(req.body);
    const count = await prisma.ticket.count({ where: { organizationId: req.user.organizationId } });
    const ticketNumber = `WZ-${1041 + count}`;

    const ticket = await prisma.ticket.create({
      data: {
        organizationId: req.user.organizationId,
        departmentId: req.user.departmentId,
        requesterId: req.user.id,
        ticketNumber,
        title: data.title,
        description: data.description,
        category: data.category || 'General HR',
        priority: data.priority || 'MEDIUM',
        status: 'OPEN',
      },
    });

    await prisma.ticketMessage.create({
      data: {
        ticketId: ticket.id,
        senderId: req.user.id,
        senderRole: req.user.role,
        content: data.description,
      },
    });

    // Run LangGraph AI workflow immediately if requested (or via BullMQ/in-process queue)
    if (data.runSyncAI !== false) {
      await runTicketWorkflow(ticket);
    } else {
      await enqueueTicketAI(ticket);
    }

    const enriched = await prisma.ticket.findUnique({
      where: { id: ticket.id },
      include: {
        requester: { select: { id: true, fullName: true, email: true, jobTitle: true, location: true, avatarUrl: true } },
        aiExecutions: { orderBy: { createdAt: 'asc' } },
        approvals: true,
        messages: true,
      },
    });

    res.status(201).json({ ticket: enriched });
  } catch (err) {
    next(err);
  }
}

export async function addTicketMessage(req, res, next) {
  try {
    const data = messageSchema.parse(req.body);
    const ticket = await prisma.ticket.findFirst({
      where: { id: req.params.id, organizationId: req.user.organizationId },
    });
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

    const message = await prisma.ticketMessage.create({
      data: {
        ticketId: ticket.id,
        senderId: req.user.id,
        senderRole: req.user.role,
        content: data.content,
        isInternal: Boolean(data.isInternal && req.user.role !== 'EMPLOYEE'),
      },
      include: { sender: { select: { id: true, fullName: true, role: true, avatarUrl: true } } },
    });

    res.status(201).json({ message });
  } catch (err) {
    next(err);
  }
}

export async function updateTicketStatus(req, res, next) {
  try {
    const { status } = z
      .object({ status: z.enum(['OPEN', 'IN_REVIEW', 'AWAITING_APPROVAL', 'RESOLVED', 'DUPLICATE', 'CLOSED']) })
      .parse(req.body);

    const ticket = await prisma.ticket.findFirst({
      where: { id: req.params.id, organizationId: req.user.organizationId },
    });
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

    const updated = await prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        status,
        resolvedAt: status === 'RESOLVED' ? new Date() : ticket.resolvedAt,
      },
    });

    await prisma.auditLog.create({
      data: {
        organizationId: req.user.organizationId,
        userId: req.user.id,
        action: 'TICKET_STATUS_UPDATED',
        resource: 'Ticket',
        resourceId: ticket.id,
        details: { from: ticket.status, to: status },
      },
    });

    res.json({ ticket: updated });
  } catch (err) {
    next(err);
  }
}

export async function approveTicketResolution(req, res, next) {
  try {
    const data = approvalSchema.parse(req.body);
    const ticket = await prisma.ticket.findFirst({
      where: { id: req.params.id, organizationId: req.user.organizationId },
      include: { approvals: { where: { status: 'PENDING' }, take: 1 } },
    });
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

    const finalReply = data.editedReply || ticket.aiSuggestedReply || 'Resolution approved by HR.';

    if (ticket.approvals[0]) {
      await prisma.approval.update({
        where: { id: ticket.approvals[0].id },
        data: {
          status: data.decision,
          reviewerId: req.user.id,
          reviewerNotes: data.reviewerNotes,
          proposedReply: finalReply,
          decidedAt: new Date(),
        },
      });
    }

    const updatedTicket = await prisma.ticket.update({
      where: { id: ticket.id },
      data: {
        status: data.decision === 'APPROVED' ? 'RESOLVED' : 'IN_REVIEW',
        resolvedAt: data.decision === 'APPROVED' ? new Date() : null,
        assigneeId: req.user.id,
      },
    });

    if (data.decision === 'APPROVED') {
      await prisma.ticketMessage.create({
        data: {
          ticketId: ticket.id,
          senderId: req.user.id,
          senderRole: 'HR',
          content: finalReply,
        },
      });
    }

    await prisma.notification.create({
      data: {
        organizationId: req.user.organizationId,
        userId: ticket.requesterId,
        title: `Ticket ${ticket.ticketNumber} ${data.decision === 'APPROVED' ? 'Resolved' : 'Updated'}`,
        message:
          data.decision === 'APPROVED'
            ? 'HR approved and sent the resolution for your request.'
            : 'HR is reviewing your request for additional details.',
        type: 'APPROVAL',
        link: '/employee',
      },
    });

    await prisma.auditLog.create({
      data: {
        organizationId: req.user.organizationId,
        userId: req.user.id,
        action: `APPROVAL_${data.decision}`,
        resource: 'Ticket',
        resourceId: ticket.id,
        details: { ticketNumber: ticket.ticketNumber },
      },
    });

    res.json({ ticket: updatedTicket, decision: data.decision });
  } catch (err) {
    next(err);
  }
}

export async function suggestFollowupReply(req, res, next) {
  try {
    const ticket = await prisma.ticket.findFirst({
      where: { id: req.params.id, organizationId: req.user.organizationId },
      include: {
        requester: { select: { fullName: true } },
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

    const transcript = ticket.messages
      .map((m) => `${m.senderRole}: ${m.content}`)
      .join('\n');
    const chunks = await searchPolicyChunks(
      req.user.organizationId,
      `${ticket.title} ${transcript}`,
      2
    );
    const policyCtx = chunks
      .map((c) => `${c.policy.title} (v${c.policy.version}): ${c.content}`)
      .join('\n');

    const llmRes = await invokeLLMWithFallback({
      systemPrompt: `You are WorkZen HR Copilot. Read the ticket and full conversation history below and write a fresh, concise, helpful follow-up reply from HR to the employee. Do NOT repeat earlier HR replies verbatim; address the latest context and next steps.`,
      userPrompt: `Employee: ${ticket.requester?.fullName}\nTicket: ${ticket.title} (${ticket.status})\nConversation:\n${transcript}\n\nRelevant Policies:\n${policyCtx}`,
      demoResponder: () => {
        const lastEmpMsg = [...ticket.messages].reverse().find((m) => m.senderRole === 'EMPLOYEE');
        const policyTitle = chunks[0]?.policy?.title || 'Company HR Policy';
        return `Hi ${ticket.requester?.fullName || 'there'}, following up on our conversation regarding "${ticket.title}"${lastEmpMsg ? ` and your latest note` : ''}: everything is aligned with our ${policyTitle}. Please let us know if you need any further assistance or confirmation from People Operations.`;
      },
    });

    res.json({
      suggestion: llmRes.text,
      provider: llmRes.provider,
      model: llmRes.model,
      isDemoFallback: llmRes.isDemoFallback,
    });
  } catch (err) {
    next(err);
  }
}
