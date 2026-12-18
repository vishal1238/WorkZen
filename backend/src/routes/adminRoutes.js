import { Router } from 'express';
import {
  getAdminOverview,
  createDepartment,
  createUser,
  getNotifications,
  markNotificationRead,
} from '../controllers/adminController.js';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';

const router = Router();

router.use(authenticate);
router.get('/notifications', getNotifications);
router.patch('/notifications/:id/read', markNotificationRead);

router.get('/overview', requireRole('ADMIN'), getAdminOverview);
router.post('/departments', requireRole('ADMIN'), createDepartment);
router.post('/users', requireRole('ADMIN'), createUser);

export default router;
