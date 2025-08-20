import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth";
import userRoutes from "./routes/users";
import plansRouter from './routes/plans';

const app = express();
app.use(cors());
app.use(express.json());     // 👈 importante, antes de usar rutas

app.get("/health", (_req, res) => res.json({ ok: true, env: process.env.NODE_ENV }));

app.use("/auth", authRoutes);   // 👈 asegura que ESTÁ
app.use("/users", userRoutes);  // 👈 asegura que ESTÁ

app.use("/plans", plansRouter);


app.listen(process.env.PORT || 4000, () => {
  console.log(`API running on http://localhost:${process.env.PORT || 4000}`);
});
