import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { env } from '../config/env.js';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  fullName: z.string().min(2),
  organizationSlug: z.string().optional(),
  jobTitle: z.string().optional(),
});

function sanitizeUser(user) {
  const { passwordHash, ...rest } = user;
  return rest;
}

export async function login(req, res, next) {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: {
        organization: { select: { id: true, name: true, slug: true } },
        department: { select: { id: true, name: true, code: true } },
      },
    });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const token = jwt.sign(
      { userId: user.id, role: user.role, organizationId: user.organizationId },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );
    await prisma.auditLog.create({
      data: {
        organizationId: user.organizationId,
        userId: user.id,
        action: 'USER_LOGIN',
        resource: 'User',
        resourceId: user.id,
        ipAddress: req.ip,
      },
    });
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
}

export async function register(req, res, next) {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: data.email.toLowerCase() } });
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }
    const org = await prisma.organization.findFirst({
      where: data.organizationSlug ? { slug: data.organizationSlug } : undefined,
    });
    if (!org) {
      return res.status(404).json({ error: 'Organization not found' });
    }
    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: {
        organizationId: org.id,
        email: data.email.toLowerCase(),
        passwordHash,
        fullName: data.fullName,
        jobTitle: data.jobTitle || 'Team Member',
        role: 'EMPLOYEE',
        avatarUrl: `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(data.fullName)}`,
      },
      include: {
        organization: { select: { id: true, name: true, slug: true } },
        department: { select: { id: true, name: true, code: true } },
      },
    });
    const token = jwt.sign(
      { userId: user.id, role: user.role, organizationId: user.organizationId },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );
    res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
}

export async function me(req, res) {
  res.json({ user: sanitizeUser(req.user) });
}
