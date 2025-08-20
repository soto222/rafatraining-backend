import { PrismaClient, Role, Status } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const hash = await bcrypt.hash('admin123', 10);

  // Admin
  const admin = await prisma.user.upsert({
    where: { email: 'admin@rafatraining.local' },
    update: {},
    create: {
      name: 'Admin',
      email: 'admin@rafatraining.local',
      passwordHash: hash,
      role: Role.ADMIN,
      status: Status.ACTIVE,
    },
  });

  // Plan público
  const plan = await prisma.plan.upsert({
    where: { id: 1 },
    update: { isPublic: true },
    create: {
      title: 'Plan de Bienvenida',
      description: 'Plan inicial para nuevos clientes',
      isPublic: true,
    },
  });

  // Asignación admin <-> plan
  await prisma.planAssign.upsert({
    where: { planId_userId: { planId: plan.id, userId: admin.id } },
    update: {},
    create: { planId: plan.id, userId: admin.id },
  });

  console.log(`✅ Seed OK: ${admin.email} con plan '${plan.title}'`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
