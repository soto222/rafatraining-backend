import { PrismaClient, Status } from '@prisma/client';
export const prisma = new PrismaClient();

export async function mustExistPlan(planId: number) {
  const plan = await prisma.plan.findUnique({ where: { id: planId } });
  if (!plan) throw Object.assign(new Error('Plan not found'), { code: 'P2025' });
  return plan;
}

export async function mustExistUser(userId: number) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw Object.assign(new Error('User not found'), { code: 'P2025' });
  return user;
}

export function assertUserAssignable(u: { status: Status }) {
  if (u.status !== Status.ACTIVE) {
    const e = new Error('User is not ACTIVE');
    (e as any).code = 'USER_NOT_ACTIVE';
    throw e;
  }
}
