import { Router, Request, Response } from "express";
import { eq, and, like, desc, sql } from "drizzle-orm";
import { db, schema } from "../db";
import { authMiddleware } from "../middleware/auth";

const router = Router();
router.use(authMiddleware);

// GET /api/leads?campaign_id=1&status=new&search=john&page=1&limit=50
router.get("/", async (req: Request, res: Response): Promise<void> => {
  const campaignId = req.query.campaign_id
    ? parseInt(req.query.campaign_id as string)
    : undefined;
  const status = req.query.status as string | undefined;
  const search = req.query.search as string | undefined;
  const page = parseInt((req.query.page as string) || "1");
  const limit = parseInt((req.query.limit as string) || "50");
  const offset = (page - 1) * limit;

  const conditions = [];
  if (campaignId) conditions.push(eq(schema.leads.campaignId, campaignId));
  if (status) conditions.push(eq(schema.leads.status, status as any));
  if (search) conditions.push(like(schema.leads.fullName, `%${search}%`));

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const rows = await db
    .select()
    .from(schema.leads)
    .where(where)
    .orderBy(desc(schema.leads.priority), desc(schema.leads.id))
    .limit(limit)
    .offset(offset);

  const countRows = await db
    .select({ count: sql<number>`count(*)` })
    .from(schema.leads)
    .where(where);

  res.json({
    leads: rows,
    total: countRows[0]?.count || 0,
    page,
    limit,
  });
});

// POST /api/leads
router.post("/", async (req: Request, res: Response): Promise<void> => {
  const { campaignId, fullName, phone, email, address, source, notes } = req.body;
  if (!campaignId || !fullName || !phone) {
    res.status(400).json({ error: "campaignId, fullName, and phone are required" });
    return;
  }

  const [lead] = await db
    .insert(schema.leads)
    .values({
      campaignId,
      fullName,
      phone,
      email: email || null,
      address: address || null,
      source: source || "manual",
      status: "new",
      notes: notes || null,
      priority: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    .returning();

  res.status(201).json({ lead });
});

// PUT /api/leads/:id
router.put("/:id", async (req: Request, res: Response): Promise<void> => {
  const id = parseInt(req.params.id as string);
  const updates = req.body;

  const rows = await db
    .select()
    .from(schema.leads)
    .where(eq(schema.leads.id, id))
    .limit(1);

  if (rows.length === 0) {
    res.status(404).json({ error: "Lead not found" });
    return;
  }

  const [lead] = await db
    .update(schema.leads)
    .set({ ...updates, updatedAt: new Date().toISOString() })
    .where(eq(schema.leads.id, id))
    .returning();

  res.json({ lead });
});

// DELETE /api/leads/:id
router.delete("/:id", async (req: Request, res: Response): Promise<void> => {
  const id = parseInt(req.params.id as string);
  await db.delete(schema.leads).where(eq(schema.leads.id, id));
  res.json({ ok: true });
});

// POST /api/leads/import (CSV rows as JSON array)
router.post("/import", async (req: Request, res: Response): Promise<void> => {
  const { campaignId, rows } = req.body;
  if (!campaignId || !Array.isArray(rows)) {
    res.status(400).json({ error: "campaignId and rows array are required" });
    return;
  }

  let imported = 0;
  for (const row of rows) {
    if (!row.phone) continue;
    await db.insert(schema.leads).values({
      campaignId,
      fullName: row.fullName || row.full_name || row.name || "Unknown",
      phone: row.phone,
      email: row.email || null,
      address: row.address || null,
      source: "csv_import",
      status: "new",
      extraData: row.extra ? JSON.stringify(row.extra) : null,
      priority: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    imported++;
  }

  res.json({ imported });
});

// POST /api/leads/bulk-assign
router.post("/bulk-assign", async (req: Request, res: Response): Promise<void> => {
  const { leadIds, agentId } = req.body;
  if (!Array.isArray(leadIds) || !agentId) {
    res.status(400).json({ error: "leadIds array and agentId are required" });
    return;
  }

  for (const id of leadIds) {
    await db
      .update(schema.leads)
      .set({
        assignedAgentId: agentId,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.leads.id, id));
  }

  res.json({ updated: leadIds.length });
});

export default router;
