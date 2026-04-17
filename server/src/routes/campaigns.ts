import { Router, Request, Response } from "express";
import { eq, desc } from "drizzle-orm";
import { db, schema } from "../db";
import { authMiddleware } from "../middleware/auth";
import { requireRole } from "../middleware/roles";

const router = Router();
router.use(authMiddleware);

// GET /api/campaigns
router.get("/", async (req: Request, res: Response): Promise<void> => {
  const rows = await db
    .select()
    .from(schema.campaigns)
    .orderBy(desc(schema.campaigns.id));
  res.json({ campaigns: rows });
});

// POST /api/campaigns
router.post(
  "/",
  requireRole("admin", "supervisor"),
  async (req: Request, res: Response): Promise<void> => {
    const { name, description, dialerMode } = req.body;
    if (!name) {
      res.status(400).json({ error: "Campaign name is required" });
      return;
    }

    const [campaign] = await db
      .insert(schema.campaigns)
      .values({
        name,
        description: description || null,
        dialerMode: dialerMode || "preview",
        status: "active",
        createdBy: req.user!.userId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .returning();

    res.status(201).json({ campaign });
  }
);

// PUT /api/campaigns/:id
router.put(
  "/:id",
  requireRole("admin", "supervisor"),
  async (req: Request, res: Response): Promise<void> => {
    const id = parseInt(req.params.id as string);
    const { name, description, dialerMode, status } = req.body;

    const rows = await db
      .select()
      .from(schema.campaigns)
      .where(eq(schema.campaigns.id, id))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: "Campaign not found" });
      return;
    }

    const [campaign] = await db
      .update(schema.campaigns)
      .set({
        ...(name && { name }),
        ...(description !== undefined && { description }),
        ...(dialerMode && { dialerMode }),
        ...(status && { status }),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.campaigns.id, id))
      .returning();

    res.json({ campaign });
  }
);

export default router;
