import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  const adminId = 5; // 👈 poné acá el id del usuario que querés como creador por defecto

  // Completar createdBy donde esté null
  const a = await prisma.plan.updateMany({
    where: { createdBy: null },
    data: { createdBy: adminId },
  });

  // Completar updatedBy donde esté null
  const b = await prisma.plan.updateMany({
    where: { updatedBy: null },
    data: { updatedBy: adminId },
  });

  console.log({ createdBy_fixed: a.count, updatedBy_fixed: b.count });
}

main().finally(() => prisma.$disconnect());
