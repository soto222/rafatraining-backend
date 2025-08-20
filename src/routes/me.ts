// src/routes/users.ts
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middlewares/auth";

const router = Router();

// Solo ADMIN lista todos
router.get("/", requireAuth(["ADMIN"]), async (req, res) => {
  try {
    const users = await prisma.user.findMany();
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: "Error al obtener usuarios" });
  }
});

// Cualquier autenticado ve su propio perfil
router.get("/me", requireAuth(), async (req, res) => {
  try {
    // @ts-ignore si aún no tipaste req.user
    const userId = req.user.id as number;
    const me = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, role: true, status: true, createdAt: true },
    });
    res.json(me);
  } catch (error) {
    res.status(500).json({ error: "Error al obtener perfil" });
  }
});

export default router;
