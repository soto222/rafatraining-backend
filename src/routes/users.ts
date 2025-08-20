import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth } from "../middlewares/auth";
import bcrypt from "bcrypt";

const router = Router();

// Solo ADMIN lista todos
router.get("/", requireAuth(["ADMIN"]), async (req, res) => {
  const users = await prisma.user.findMany({
    select: { id:true, name:true, email:true, role:true, status:true, createdAt:true }
  });
  res.json(users);
});

// Cualquier autenticado ve su perfil
router.get("/me", requireAuth(), async (req, res) => {
  const userId = req.user!.id;
  const me = await prisma.user.findUnique({
    where: { id: userId },
    select: { id:true, name:true, email:true, role:true, status:true, createdAt:true }
  });
  res.json(me);
});

router.patch("/me", requireAuth(), async (req, res) => {
  try {
    const userId = req.user!.id;
    const { name, email, currentPassword, newPassword } = req.body ?? {};

    // No permitir cambiar rol ni status desde aquí
    if ("role" in req.body || "status" in req.body) {
      return res.status(400).json({ error: "No se permite cambiar role/status en este endpoint" });
    }

    const updates: any = {};
    if (name) updates.name = name;
    if (email) updates.email = email;

    // Cambio de contraseña (opcional) → requiere currentPassword y newPassword
    if (currentPassword || newPassword) {
      if (!currentPassword || !newPassword) {
        return res.status(400).json({ error: "Para cambiar contraseña se requieren currentPassword y newPassword" });
      }
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) return res.status(404).json({ error: "Usuario no encontrado" });

      const ok = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!ok) return res.status(400).json({ error: "currentPassword incorrecta" });

      updates.passwordHash = await bcrypt.hash(newPassword, 10);
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: updates,
      select: { id: true, name: true, email: true, role: true, status: true, createdAt: true },
    });

    return res.json(updated);
  } catch (err: any) {
    // violación de unique (email duplicado), etc.
    if (err.code === "P2002") {
      return res.status(409).json({ error: "Email ya en uso" });
    }
    return res.status(500).json({ error: "Error al actualizar perfil" });
  }
});

export default router;
