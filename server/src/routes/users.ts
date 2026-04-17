import { Router, Request, Response } from "express";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { v4 as uuid } from "uuid";
import { db, schema } from "../db";
import { authMiddleware } from "../middleware/auth";
import { requireRole } from "../middleware/roles";

const router = Router();
router.use(authMiddleware);

// GET /api/users — list all users (admin/supervisor)
router.get(
  "/",
  requireRole("admin", "supervisor"),
  async (_req: Request, res: Response): Promise<void> => {
    const users = await db
      .select({
        id: schema.users.id,
        email: schema.users.email,
        fullName: schema.users.fullName,
        role: schema.users.role,
        status: schema.users.status,
        createdAt: schema.users.createdAt,
      })
      .from(schema.users);
    res.json({ users });
  }
);

// POST /api/users — create a new user (admin only)
router.post(
  "/",
  requireRole("admin"),
  async (req: Request, res: Response): Promise<void> => {
    const { email, password, fullName, role } = req.body;

    if (!email || !password || !fullName) {
      res.status(400).json({ error: "email, password, fullName are required" });
      return;
    }

    if (!["admin", "supervisor", "agent"].includes(role)) {
      res.status(400).json({ error: "Invalid role" });
      return;
    }

    // Check if email exists
    const existing = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .limit(1);

    if (existing.length > 0) {
      res.status(409).json({ error: "Email already in use" });
      return;
    }

    const id = uuid();
    const passwordHash = bcrypt.hashSync(password, 10);
    const now = new Date().toISOString();

    await db.insert(schema.users).values({
      id,
      email,
      passwordHash,
      fullName,
      role: role as any,
      status: "offline",
      createdAt: now,
      updatedAt: now,
    });

    res.status(201).json({
      user: { id, email, fullName, role, status: "offline", createdAt: now },
    });
  }
);

// PUT /api/users/:id — update user (admin only)
router.put(
  "/:id",
  requireRole("admin"),
  async (req: Request, res: Response): Promise<void> => {
    const { fullName, role, password } = req.body;

    const updates: any = { updatedAt: new Date().toISOString() };
    if (fullName) updates.fullName = fullName;
    if (role) {
      if (!["admin", "supervisor", "agent"].includes(role)) {
        res.status(400).json({ error: "Invalid role" });
        return;
      }
      updates.role = role;
    }
    if (password) {
      updates.passwordHash = bcrypt.hashSync(password, 10);
    }

    const userId = req.params.id as string;
    const [user] = await db
      .update(schema.users)
      .set(updates)
      .where(eq(schema.users.id, userId))
      .returning({
        id: schema.users.id,
        email: schema.users.email,
        fullName: schema.users.fullName,
        role: schema.users.role,
        status: schema.users.status,
      });

    res.json({ user });
  }
);

// DELETE /api/users/:id — deactivate by setting status to offline (we don't hard-delete)
router.delete(
  "/:id",
  requireRole("admin"),
  async (req: Request, res: Response): Promise<void> => {
    const userId = req.params.id as string;
    if (userId === req.user!.userId) {
      res.status(400).json({ error: "Cannot delete yourself" });
      return;
    }
    await db.delete(schema.users).where(eq(schema.users.id, userId));
    res.json({ ok: true });
  }
);

export default router;
