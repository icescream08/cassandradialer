import { Router, Request, Response } from "express";
import { and, eq, ne } from "drizzle-orm";
import { db, schema } from "../db";
import { authMiddleware } from "../middleware/auth";
import { requireRole } from "../middleware/roles";

const router = Router();
router.use(authMiddleware);

// We exclude the "system_config" integration type from the list — that's internal
const SYSTEM_CONFIG = "system_config";

// GET /api/integrations — list user-facing integrations
router.get(
  "/",
  requireRole("admin", "supervisor"),
  async (_req: Request, res: Response): Promise<void> => {
    const rows = await db
      .select()
      .from(schema.integrations)
      .where(ne(schema.integrations.type, SYSTEM_CONFIG));

    // Parse config JSON
    const integrations = rows.map((r) => {
      let config: any = {};
      try {
        config = JSON.parse(r.config || "{}");
      } catch {}
      return { ...r, config };
    });

    res.json({ integrations });
  }
);

// POST /api/integrations — create a new integration (e.g. webhook)
router.post(
  "/",
  requireRole("admin", "supervisor"),
  async (req: Request, res: Response): Promise<void> => {
    const { type, name, config } = req.body;

    if (!type || !name) {
      res.status(400).json({ error: "type and name are required" });
      return;
    }

    if (type === SYSTEM_CONFIG) {
      res.status(400).json({ error: "Reserved type" });
      return;
    }

    const [integration] = await db
      .insert(schema.integrations)
      .values({
        type,
        name,
        config: JSON.stringify(config || {}),
        isActive: true,
        createdBy: req.user!.userId,
        createdAt: new Date().toISOString(),
      })
      .returning();

    res.status(201).json({ integration });
  }
);

// PUT /api/integrations/:id — update integration
router.put(
  "/:id",
  requireRole("admin", "supervisor"),
  async (req: Request, res: Response): Promise<void> => {
    const id = parseInt(req.params.id as string);
    const { name, config, isActive } = req.body;

    const updates: any = {};
    if (name !== undefined) updates.name = name;
    if (config !== undefined) updates.config = JSON.stringify(config);
    if (isActive !== undefined) updates.isActive = isActive;

    const [integration] = await db
      .update(schema.integrations)
      .set(updates)
      .where(
        and(eq(schema.integrations.id, id), ne(schema.integrations.type, SYSTEM_CONFIG))
      )
      .returning();

    res.json({ integration });
  }
);

// DELETE /api/integrations/:id
router.delete(
  "/:id",
  requireRole("admin"),
  async (req: Request, res: Response): Promise<void> => {
    const id = parseInt(req.params.id as string);
    await db
      .delete(schema.integrations)
      .where(
        and(eq(schema.integrations.id, id), ne(schema.integrations.type, SYSTEM_CONFIG))
      );
    res.json({ ok: true });
  }
);

export default router;
