import jwt from "jsonwebtoken";
import { Request, Response, NextFunction } from "express";

// middlewares/auth.ts
export type Role = "ADMIN" | "CLIENT";

export interface AuthPayload {
  id: number;
  role: Role;
  email: string;
}

export const requireAuth = (roles?: Role[]) =>
  (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = (req.headers.authorization || "").replace("Bearer ", "");
      const payload = jwt.verify(token, process.env.JWT_SECRET!) as AuthPayload;
      if (roles && roles.length && !roles.includes(payload.role))
        return res.sendStatus(403);
      // @ts-ignore
      req.user = payload;
      next();
    } catch {
      res.sendStatus(401);
    }
  };
