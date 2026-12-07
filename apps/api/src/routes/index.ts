import { Router } from 'express';
import { getDatabaseStatus } from '../config/db.js';
import { openApiSpec, renderSwaggerHtml } from '../config/openapi.js';
import { DEMO_PASSWORD, seedDemoEnvironment } from '../utils/seedDemo.js';
import analyticsRoutes from './analyticsRoutes.js';
import authRoutes from './authRoutes.js';
import customerRoutes from './customerRoutes.js';
import dealRoutes from './dealRoutes.js';
import leadRoutes from './leadRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import projectRoutes from './projectRoutes.js';
import searchRoutes from './searchRoutes.js';
import settingsRoutes from './settingsRoutes.js';
import taskRoutes from './taskRoutes.js';
import teamRoutes from './teamRoutes.js';

const router = Router();

router.get('/health', (_req, res) => {
  const db = getDatabaseStatus();
  res.status(200).json({
    success: true,
    data: {
      service: 'worksphere-api',
      version: '1.0.0',
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      database: db,
    },
  });
});

router.get('/ready', (_req, res) => {
  const db = getDatabaseStatus();
  const isReady = db.readyState === 1;
  res.status(isReady ? 200 : 503).json({
    success: isReady,
    data: {
      ready: isReady,
      database: db,
    },
  });
});

router.get('/openapi.json', (_req, res) => {
  res.status(200).json(openApiSpec);
});

router.get('/docs', (_req, res) => {
  res.setHeader('Content-Type', 'text/html');
  res.status(200).send(renderSwaggerHtml());
});

router.get('/demo-accounts', (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      organization: 'NovaTech Solutions',
      defaultPassword: DEMO_PASSWORD,
      accounts: [
        {
          role: 'ORG_ADMIN',
          name: 'Alex Morgan',
          title: 'Chief Executive Officer',
          email: 'alex.morgan@novatech.demo',
          password: DEMO_PASSWORD,
        },
        {
          role: 'MANAGER',
          name: 'Sarah Chen',
          title: 'VP of Engineering & Delivery',
          email: 'sarah.chen@novatech.demo',
          password: DEMO_PASSWORD,
        },
        {
          role: 'MANAGER',
          name: 'Marcus Vance',
          title: 'Director of Revenue & Growth',
          email: 'marcus.vance@novatech.demo',
          password: DEMO_PASSWORD,
        },
        {
          role: 'EMPLOYEE',
          name: 'Elena Rostova',
          title: 'Staff Full-Stack Engineer',
          email: 'elena.rostova@novatech.demo',
          password: DEMO_PASSWORD,
        },
      ],
    },
  });
});

router.post('/demo-reset', async (_req, res, next) => {
  try {
    await seedDemoEnvironment(true);
    res.status(200).json({
      success: true,
      data: { message: 'NovaTech Solutions demo data reset to fresh state.' },
    });
  } catch (error) {
    next(error);
  }
});

router.use('/auth', authRoutes);
router.use('/leads', leadRoutes);
router.use('/customers', customerRoutes);
router.use('/deals', dealRoutes);
router.use('/projects', projectRoutes);
router.use('/tasks', taskRoutes);
router.use('/team', teamRoutes);
router.use('/notifications', notificationRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/search', searchRoutes);
router.use('/settings', settingsRoutes);

export default router;
