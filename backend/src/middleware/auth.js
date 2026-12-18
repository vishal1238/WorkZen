import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/db.js';
import { cacheGet, cacheSet } from '../config/redis.js';

export async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const token = header.slice(7);
    const decoded = jwt.verify(token, env.jwtSecret);
    const cacheKey = `auth:user:${decoded.userId}`;
    let user = await cacheGet(cacheKey);
    if (!user) {
      user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        include: {
          organization: { select: { id: true, name: true, slug: true } },
          department: { select: { id: true, name: true, code: true } },
        },
      });
      if (user && user.isActive) {
        await cacheSet(cacheKey, user, 60);
      }
    }
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid or inactive user' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}
