// src/routes/plans.ts
import { Router, Request, Response, NextFunction } from "express";
import { Role } from "@prisma/client";
import { requireAuth } from "../middlewares/requireAuth";
import { prisma, mustExistPlan, mustExistUser, assertUserAssignable } from "../lib/db";
import { z } from "zod";

const router = Router();

// ==== Tipos auxiliares para el JWT ====
type JwtUser = { id: number; email: string; role: Role };
type AuthRequest = Request & { user: JwtUser };

// ==== Helpers ====
function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (req.user?.role !== Role.ADMIN) return res.status(403).json({ error: "Admin only" });
  next();
}

// Wrapper para manejar errores async
const asyncH =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req, res, next).catch((e: any) => {
      if (e?.code === "P2002") return res.status(409).json({ error: "Duplicado" });
      if (e?.code === "P2025") return res.status(404).json({ error: "No encontrado" });
      if (e?.code === "USER_NOT_ACTIVE") return res.status(400).json({ error: "Usuario no está ACTIVE" });
      console.error(e);
      return res.status(500).json({ error: "Server error" });
    });

// ==== Validaciones ====
const PlanSchema = z.object({
  title: z.string().min(3),
  description: z.string().optional(),
  isPublic: z.boolean().optional(),
});

// =================== RUTAS ===================

// GET /plans  → listado (admin ve todos; no admin solo públicos) + include de auditoría
router.get(
  "/",
  asyncH(async (req: Request, res: Response) => {
    const role = (req as any).user?.role as Role | undefined;
    const isAdmin = role === Role.ADMIN;

    const page = Math.max(Number(req.query.page ?? 1), 1);
    const pageSize = Math.min(Math.max(Number(req.query.pageSize ?? 10), 1), 100);
    const search = String(req.query.search ?? "").trim();

    const where: any = {};
    if (!isAdmin) where.isPublic = true;
    if (search) where.title = { contains: search, mode: "insensitive" };

    const [items, total] = await Promise.all([
      prisma.plan.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { id: "asc" },
        include: {
          createdByUser: { select: { id: true, name: true, email: true } },
          updatedByUser: { select: { id: true, name: true, email: true } },
        },
      }),
      prisma.plan.count({ where }),
    ]);

    const totalPages = Math.max(Math.ceil(total / pageSize), 1);
    const safePage = Math.min(page, totalPages);

    if (safePage !== page && total > 0) {
      const items2 = await prisma.plan.findMany({
        where,
        skip: (safePage - 1) * pageSize,
        take: pageSize,
        orderBy: { id: "asc" },
        include: {
          createdByUser: { select: { id: true, name: true, email: true } },
          updatedByUser: { select: { id: true, name: true, email: true } },
        },
      });
      return res.json({ items: items2, total, page: safePage, pageSize, totalPages });
    }

    res.json({ items, total, page, pageSize, totalPages });
  })
);

// GET /plans/mine  → planes asignados al usuario logueado (con fecha de asignación)
router.get(
  "/mine",
  requireAuth,
  asyncH(async (req: Request, res: Response) => {
    const userId = (req as AuthRequest).user.id;
    const plans = await prisma.plan.findMany({
      where: { assignedTo: { some: { userId } } },
      include: {
        assignedTo: { where: { userId }, select: { createdAt: true } },
        createdByUser: { select: { id: true, name: true, email: true } },
        updatedByUser: { select: { id: true, name: true, email: true } },
      },
      orderBy: { id: "asc" },
    });
    res.json(plans);
  })
);

// POST /plans  → crear (solo ADMIN) + evita títulos duplicados + auditoría
router.post(
  "/",
  requireAuth,
  (req: Request, res: Response, next: NextFunction) => requireAdmin(req as AuthRequest, res, next),
  asyncH(async (req: Request, res: Response) => {
    const data = PlanSchema.parse(req.body);

    const exists = await prisma.plan.findFirst({ where: { title: data.title } });
    if (exists) return res.status(409).json({ error: "Título ya existe" });

    const userId = (req as AuthRequest).user.id;

    const plan = await prisma.plan.create({
      data: {
        ...data,
        isPublic: data.isPublic ?? false,
        createdBy: userId,
        updatedBy: userId,
      },
      include: {
        createdByUser: { select: { id: true, name: true, email: true } },
        updatedByUser: { select: { id: true, name: true, email: true } },
      },
    });
    res.status(201).json(plan);
  })
);

// PATCH /plans/:id  → editar (solo ADMIN) + auditoría updatedBy
router.patch(
  "/:id",
  requireAuth,
  (req: Request, res: Response, next: NextFunction) => requireAdmin(req as AuthRequest, res, next),
  asyncH(async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    await mustExistPlan(id);

    const data = PlanSchema.partial().parse(req.body);
    const userId = (req as AuthRequest).user.id;

    const plan = await prisma.plan.update({
      where: { id },
      data: { ...data, updatedBy: userId },
      include: {
        createdByUser: { select: { id: true, name: true, email: true } },
        updatedByUser: { select: { id: true, name: true, email: true } },
      },
    });
    res.json(plan);
  })
);

// DELETE /plans/:id  → borrar (solo ADMIN)
router.delete(
  "/:id",
  requireAuth,
  (req: Request, res: Response, next: NextFunction) => requireAdmin(req as AuthRequest, res, next),
  asyncH(async (req: Request, res: Response) => {
    const id = Number(req.params.id);
    await mustExistPlan(id);
    await prisma.plan.delete({ where: { id } });
    res.status(204).send();
  })
);

// POST /plans/:id/assign/:userId  → asignar (solo ADMIN) (devuelve la asignación con datos del usuario)
router.post(
  "/:id/assign/:userId",
  requireAuth,
  (req: Request, res: Response, next: NextFunction) => requireAdmin(req as AuthRequest, res, next),
  asyncH(async (req: Request, res: Response) => {
    const planId = Number(req.params.id);
    const userId = Number(req.params.userId);

    await mustExistPlan(planId);
    const user = await mustExistUser(userId);
    assertUserAssignable(user); // solo ACTIVE

    const assign = await prisma.planAssign.upsert({
      where: { planId_userId: { planId, userId } },
      update: {},
      create: { planId, userId },
      include: { user: { select: { id: true, name: true, email: true, status: true } } },
    });
    res.json(assign);
  })
);

// DELETE /plans/:id/assign/:userId  → quitar asignación (solo ADMIN)
router.delete(
  "/:id/assign/:userId",
  requireAuth,
  (req: Request, res: Response, next: NextFunction) => requireAdmin(req as AuthRequest, res, next),
  asyncH(async (req: Request, res: Response) => {
    const planId = Number(req.params.id);
    const userId = Number(req.params.userId);

    await mustExistPlan(planId);
    await mustExistUser(userId);

    await prisma.planAssign.delete({ where: { planId_userId: { planId, userId } } });
    res.status(204).send();
  })
);

export default router;
