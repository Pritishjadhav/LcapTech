import crypto from 'crypto';
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { registerRealtimeClient } from '../services/realtime.js';

const router = Router();

router.get('/stream', requireAuth, (req, res) => {
  const auth = req.auth!;
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const clientId = crypto.randomUUID();
  res.write(
    `event: connected\ndata: ${JSON.stringify({
      clientId,
      role: auth.role,
      timestamp: new Date().toISOString(),
    })}\n\n`
  );

  const unregister = registerRealtimeClient({
    id: clientId,
    userId: auth.userId,
    role: auth.role,
    employeeProfileId: auth.employeeProfileId,
    managerProfileId: auth.managerProfileId,
    res,
  });

  req.on('close', unregister);
  req.on('aborted', unregister);
});

export default router;
