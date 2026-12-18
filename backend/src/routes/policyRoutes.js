import { Router } from 'express';
import { listPolicies, createPolicy, deletePolicy } from '../controllers/policyController.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';

const router = Router();

router.use(authenticate);
router.get('/', listPolicies);
router.post('/', requireRole('HR', 'ADMIN'), createPolicy);
router.delete('/:id', requireRole('HR', 'ADMIN'), deletePolicy);

export default router;
