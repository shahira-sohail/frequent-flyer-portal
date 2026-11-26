import { Router } from 'express';
import memberRoutes from './memberRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';

const router = Router();

router.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', timestamp: new Date().toISOString() });
});

router.use('/members', memberRoutes);
router.use('/dashboard', dashboardRoutes);

export default router;
