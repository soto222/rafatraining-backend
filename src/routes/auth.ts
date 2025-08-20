import { Router } from "express";
import { prisma } from "../lib/prisma";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { requireAuth } from "../middlewares/auth";

const router = Router();

// REGISTER: siempre CLIENT
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body ?? {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: "name, email y password son obligatorios" });
    }
    // Evitar que el cliente fuerce un rol
    if ("role" in req.body) {
      return res.status(400).json({ error: "No se permite especificar role" });
    }

    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) return res.status(409).json({ error: "Email ya registrado" });

    const hash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: hash,
        role: "CLIENT",
        status: "ACTIVE",
      },
      select: { id: true, name: true, email: true, role: true, status: true, createdAt: true },
    });

    // opcional: devolver token para autologin del alumno
    const token = jwt.sign(
      { id: user.id, role: user.role, email: user.email },
      process.env.JWT_SECRET!,
      { expiresIn: "7d" }
    );

    return res.status(201).json({ ...user, token });
  } catch (err) {
    return res.status(500).json({ error: "Error en el registro" });
  }
});

// LOGIN
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      return res.status(400).json({ error: "email y password son obligatorios" });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(401).json({ error: "Credenciales inválidas" });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: "Credenciales inválidas" });

    const token = jwt.sign(
      { id: user.id, role: user.role, email: user.email },
      process.env.JWT_SECRET!,
      { expiresIn: "7d" }
    );

    return res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      token,
    });
  } catch (err) {
    return res.status(500).json({ error: "Error en el login" });
  }
});
// GET /me  → devuelve el usuario del token
router.get("/me", requireAuth(), async (req, res) => {
  try {
    const { id } = (req as any).user; // si aún no tipaste req.user
    const me = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!me) return res.status(404).json({ error: "User not found" });
    return res.json(me);
  } catch (err) {
    return res.status(500).json({ error: "Error obteniendo /me" });
  }
});



export default router;
