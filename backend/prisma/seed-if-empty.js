import { PrismaClient } from '@prisma/client';
import { spawnSync } from 'node:child_process';

const prisma = new PrismaClient();

try {
  const organizations = await prisma.organization.count();
  if (organizations > 0) {
    console.log('Database already contains data; skipping demo seed.');
  } else {
    console.log('Database is empty; adding WorkZen demo data.');
    await prisma.$disconnect();
    const result = spawnSync(process.execPath, ['prisma/seed.js'], { stdio: 'inherit' });
    process.exit(result.status ?? 1);
  }
} catch (error) {
  console.error('Unable to determine whether the database needs seeding:', error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
