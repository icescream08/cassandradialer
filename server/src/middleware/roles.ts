import { Request, Response, NextFunction } from "express";

type Role = "admin" | "supervisor" | "agent";

// Role hierarchy: admin > supervisor > agent
const ROLE_LEVEL: Record<Role, number> = {
  admin: 3,
  supervisor: 2,
  agent: 1,
};

/** Require at least the given role level */
export function requireRole(...allowed: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Not authenticated" });
      return;
    }
    if (!allowed.includes(req.user.role)) {
      res.status(403).json({ error: "Insufficient permissions" });
      return;
    }
    next();
  };
}
