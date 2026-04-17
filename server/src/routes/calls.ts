import { Router, Request, Response } from "express";
import { eq, and, desc, sql } from "drizzle-orm";
import { db, schema } from "../db";
import { authMiddleware } from "../middleware/auth";

const router = Router();
router.use(authMiddleware);

// GET /api/calls?campaign_id=1
router.get("/", async (req: Request, res: Response): Promise<void> => {
  const campaignId = req.query.campaign_id
    ? parseInt(req.query.campaign_id as string)
    : undefined;

  const conditions = [];
  if (campaignId) conditions.push(eq(schema.calls.campaignId, campaignId));

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const rows = await db
    .select()
    .from(schema.calls)
    .where(where)
    .orderBy(desc(schema.calls.id))
    .limit(100);

  res.json({ calls: rows });
});

// POST /api/calls — initiate a call (mock telephony for now)
router.post("/", async (req: Request, res: Response): Promise<void> => {
  const { campaignId, leadId } = req.body;
  const agentId = req.user!.userId;

  if (!campaignId || !leadId) {
    res.status(400).json({ error: "campaignId and leadId are required" });
    return;
  }

  const [call] = await db
    .insert(schema.calls)
    .values({
      campaignId,
      leadId,
      agentId,
      direction: "outbound",
      status: "initiated",
      startedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    })
    .returning();

  // Update agent status to on_call
  await db
    .update(schema.users)
    .set({ status: "on_call", updatedAt: new Date().toISOString() })
    .where(eq(schema.users.id, agentId));

  // Update lead last_call_date
  await db
    .update(schema.leads)
    .set({ lastCallDate: new Date().toISOString(), updatedAt: new Date().toISOString() })
    .where(eq(schema.leads.id, leadId));

  res.status(201).json({ call });
});

// PUT /api/calls/:id/end — end a call
router.put("/:id/end", async (req: Request, res: Response): Promise<void> => {
  const id = parseInt(req.params.id as string);
  const now = new Date().toISOString();

  const rows = await db
    .select()
    .from(schema.calls)
    .where(eq(schema.calls.id, id))
    .limit(1);

  if (rows.length === 0) {
    res.status(404).json({ error: "Call not found" });
    return;
  }

  const call = rows[0];
  const startedAt = call.startedAt ? new Date(call.startedAt).getTime() : Date.now();
  const durationSeconds = Math.round((Date.now() - startedAt) / 1000);

  const [updated] = await db
    .update(schema.calls)
    .set({ status: "completed", endedAt: now, durationSeconds })
    .where(eq(schema.calls.id, id))
    .returning();

  // Set agent back to available
  await db
    .update(schema.users)
    .set({ status: "available", updatedAt: now })
    .where(eq(schema.users.id, call.agentId));

  res.json({ call: updated });
});

export default router;
