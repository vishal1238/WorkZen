import { Queue, Worker } from 'bullmq';
import { redisAvailable, redisClient } from '../config/redis.js';
import { runTicketWorkflow } from '../ai/workflows/ticketWorkflow.js';

let ticketQueue = null;

if (redisAvailable && redisClient) {
  ticketQueue = new Queue('workzen-ticket-ai', { connection: redisClient });
  new Worker(
    'workzen-ticket-ai',
    async (job) => {
      await runTicketWorkflow(job.data.ticket);
    },
    { connection: redisClient }
  );
}

/**
 * Enqueues a ticket for LangGraph AI processing.
 * Uses BullMQ + Redis if available, otherwise runs asynchronously in-process.
 */
export async function enqueueTicketAI(ticket) {
  if (ticketQueue) {
    await ticketQueue.add('process-ticket', { ticket }, { removeOnComplete: true, attempts: 2 });
    return { mode: 'bullmq' };
  }

  // In-process async fallback
  setImmediate(async () => {
    try {
      await runTicketWorkflow(ticket);
    } catch (err) {
      console.error('[AIQueue Fallback] Workflow error:', err);
    }
  });
  return { mode: 'in-process' };
}
