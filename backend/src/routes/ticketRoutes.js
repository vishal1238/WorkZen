import { Router } from 'express';
import {
  listTickets,
  getTicketById,
  createTicket,
  addTicketMessage,
  updateTicketStatus,
  approveTicketResolution,
  suggestFollowupReply,
} from '../controllers/ticketController.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';

const router = Router();

router.use(authenticate);
router.get('/', listTickets);
router.post('/', createTicket);
router.get('/:id', getTicketById);
router.post('/:id/messages', addTicketMessage);
router.patch('/:id/status', requireRole('HR', 'ADMIN'), updateTicketStatus);
router.post('/:id/approve', requireRole('HR', 'ADMIN'), approveTicketResolution);
router.post('/:id/ai-suggest', requireRole('HR', 'ADMIN'), suggestFollowupReply);

export default router;
