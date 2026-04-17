import { Router, Request, Response } from "express";
import { eq, and } from "drizzle-orm";
import { db, schema } from "../db";
import { authMiddleware } from "../middleware/auth";
import { requireRole } from "../middleware/roles";

const router = Router();
router.use(authMiddleware);

// GET /api/scripts?campaign_id=1 — returns the active script for a campaign
router.get("/", async (req: Request, res: Response): Promise<void> => {
  const campaignId = req.query.campaign_id
    ? parseInt(req.query.campaign_id as string)
    : undefined;

  if (!campaignId) {
    res.status(400).json({ error: "campaign_id is required" });
    return;
  }

  const rows = await db
    .select()
    .from(schema.scripts)
    .where(
      and(
        eq(schema.scripts.campaignId, campaignId),
        eq(schema.scripts.isActive, true)
      )
    )
    .limit(1);

  if (rows.length === 0) {
    res.json({ script: null });
    return;
  }

  const script = rows[0];
  // Parse the sections JSON for the client
  let sections: any = {};
  try {
    sections = JSON.parse(script.sections);
  } catch {}

  res.json({
    script: {
      id: script.id,
      campaignId: script.campaignId,
      title: script.title,
      sections,
      isActive: script.isActive,
    },
  });
});

// POST /api/scripts — create or update the script for a campaign
router.post(
  "/",
  requireRole("admin", "supervisor"),
  async (req: Request, res: Response): Promise<void> => {
    const { campaignId, title, sections } = req.body;
    if (!campaignId || !title || !sections) {
      res.status(400).json({ error: "campaignId, title, and sections are required" });
      return;
    }

    // Deactivate existing scripts for this campaign
    await db
      .update(schema.scripts)
      .set({ isActive: false })
      .where(eq(schema.scripts.campaignId, campaignId));

    const [script] = await db
      .insert(schema.scripts)
      .values({
        campaignId,
        title,
        sections: JSON.stringify(sections),
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .returning();

    res.status(201).json({ script });
  }
);

// PUT /api/scripts/:id — update an existing script
router.put(
  "/:id",
  requireRole("admin", "supervisor"),
  async (req: Request, res: Response): Promise<void> => {
    const id = parseInt(req.params.id as string);
    const { title, sections } = req.body;

    const [script] = await db
      .update(schema.scripts)
      .set({
        ...(title && { title }),
        ...(sections && { sections: JSON.stringify(sections) }),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.scripts.id, id))
      .returning();

    res.json({ script });
  }
);

export default router;
