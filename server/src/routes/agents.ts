import { Router, Request, Response } from "express";
import { eq } from "drizzle-orm";
import { db, schema } from "../db";
import { authMiddleware } from "../middleware/auth";

const router = Router();
router.use(authMiddleware);

// GET /api/agents — list all agents (and supervisors)
router.get("/", async (req: Request, res: Response): Promise<void> => {
  const rows = await db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      fullName: schema.users.fullName,
      role: schema.users.role,
      status: schema.users.status,
    })
    .from(schema.users);
  res.json({ agents: rows });
});

// PUT /api/agents/:id/status
router.put("/:id/status", async (req: Request, res: Response): Promise<void> => {
  const { status } = req.body;
  if (!["available", "on_call", "break", "offline"].includes(status)) {
    res.status(400).json({ error: "Invalid status" });
    return;
  }
  await db
    .update(schema.users)
    .set({ status, updatedAt: new Date().toISOString() })
    .where(eq(schema.users.id, req.params.id as string));
  res.json({ ok: true });
});

export default router;
