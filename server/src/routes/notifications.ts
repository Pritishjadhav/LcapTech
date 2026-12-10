import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { requireAuth, requirePasswordChanged } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requirePasswordChanged);

router.get('/', async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const statusWhere =
      status === 'unread' ? { isRead: false } : status === 'read' ? { isRead: true } : {};

    const [notifications, unreadCount, totalCount] = await Promise.all([
      prisma.notification.findMany({
        where: { userId, ...statusWhere },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.notification.count({ where: { userId, isRead: false } }),
      prisma.notification.count({ where: { userId } }),
    ]);
    res.json({ notifications, unreadCount, totalCount });
  } catch (err) {
    next(err);
  }
});

router.patch('/read-all', async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    res.json({ success: true, unreadCount: 0 });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const updated = await prisma.notification.updateMany({
      where: { id: String(req.params.id), userId },
      data: { isRead: true },
    });
    if (updated.count === 0) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    const unreadCount = await prisma.notification.count({ where: { userId, isRead: false } });
    res.json({ success: true, unreadCount });
  } catch (err) {
    next(err);
  }
});

router.delete('/clear-read', async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const deleted = await prisma.notification.deleteMany({
      where: { userId, isRead: true },
    });
    const unreadCount = await prisma.notification.count({ where: { userId, isRead: false } });
    res.json({ success: true, deletedCount: deleted.count, unreadCount });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const deleted = await prisma.notification.deleteMany({
      where: { id: String(req.params.id), userId },
    });
    if (deleted.count === 0) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    const unreadCount = await prisma.notification.count({ where: { userId, isRead: false } });
    res.json({ success: true, unreadCount });
  } catch (err) {
    next(err);
  }
});

export default router;
