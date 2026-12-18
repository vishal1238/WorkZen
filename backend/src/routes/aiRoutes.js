import { Router } from 'express';
import {
  askPolicyAssistant,
  getIssueRadar,
  analyzeIssueRadar,
  getImpactDashboard,
  getKnowledgeGaps,
} from '../controllers/aiController.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { aiLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(authenticate);
router.post('/policy-ask', aiLimiter, askPolicyAssistant);
router.get('/radar', requireRole('HR', 'ADMIN'), getIssueRadar);
router.post('/radar/analyze', requireRole('HR', 'ADMIN'), aiLimiter, analyzeIssueRadar);
router.get('/impact', requireRole('HR', 'ADMIN'), getImpactDashboard);
router.get('/knowledge-gaps', requireRole('HR', 'ADMIN'), getKnowledgeGaps);

export default router;
