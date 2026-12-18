import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../config/db.js';

export async function getAdminOverview(req, res, next) {
  try {
    const orgId = req.user.organizationId;
    const [organization, departments, users, auditLogs] = await Promise.all([
      prisma.organization.findUnique({ where: { id: orgId } }),
      prisma.department.findMany({
        where: { organizationId: orgId },
        include: { _count: { select: { users: true, tickets: true } } },
      }),
      prisma.user.findMany({
        where: { organizationId: orgId },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          jobTitle: true,
          location: true,
          isActive: true,
          department: { select: { id: true, name: true, code: true } },
          createdAt: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.auditLog.findMany({
        where: { organizationId: orgId },
        include: { user: { select: { fullName: true, email: true, role: true } } },
        orderBy: { createdAt: 'desc' },
        take: 40,
      }),
    ]);

    res.json({ organization, departments, users, auditLogs });
  } catch (err) {
    next(err);
  }
}

export async function createDepartment(req, res, next) {
  try {
    const data = z
      .object({
        name: z.string().min(2),
        code: z.string().min(2).max(8),
        description: z.string().optional(),
        headEmail: z.string().email().optional(),
      })
      .parse(req.body);

    const dept = await prisma.department.create({
      data: {
        organizationId: req.user.organizationId,
        name: data.name,
        code: data.code.toUpperCase(),
        description: data.description,
        headEmail: data.headEmail,
      },
    });
    res.status(201).json({ department: dept });
  } catch (err) {
    next(err);
  }
}

export async function createUser(req, res, next) {
  try {
    const data = z
      .object({
        fullName: z.string().min(2),
        email: z.string().email(),
        role: z.enum(['EMPLOYEE', 'HR', 'ADMIN']),
        departmentId: z.string().optional(),
        jobTitle: z.string().optional(),
        location: z.string().optional(),
      })
      .parse(req.body);

    const passwordHash = await bcrypt.hash('WorkZen@2026', 10);
    const user = await prisma.user.create({
      data: {
        organizationId: req.user.organizationId,
        departmentId: data.departmentId || null,
        email: data.email.toLowerCase(),
        passwordHash,
        fullName: data.fullName,
        role: data.role,
        jobTitle: data.jobTitle || 'Team Member',
        location: data.location || 'Remote',
        avatarUrl: `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(data.fullName)}`,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        jobTitle: true,
        location: true,
        isActive: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        organizationId: req.user.organizationId,
        userId: req.user.id,
        action: 'USER_CREATED',
        resource: 'User',
        resourceId: user.id,
        details: { email: user.email, role: user.role },
      },
    });

    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
}

export async function getNotifications(req, res, next) {
  try {
    const notifications = await prisma.notification.findMany({
      where: {
        organizationId: req.user.organizationId,
        OR: [{ userId: req.user.id }, { userId: null }],
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    res.json({ notifications });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    const notification = await prisma.notification.updateMany({
      where: { id: req.params.id, organizationId: req.user.organizationId },
      data: { isRead: true },
    });
    res.json({ updated: notification.count > 0 });
  } catch (err) {
    next(err);
  }
}
