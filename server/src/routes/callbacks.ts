import { Router, Request, Response } from "express";
import { eq, and, gte, lte, desc, asc } from "drizzle-orm";
import { db, schema } from "../db";
import { authMiddleware } from "../middleware/auth";

const router = Router();
router.use(authMiddleware);

// GET /api/callbacks?status=pending&agent_id=X&range=today|week|overdue
router.get("/", async (req: Request, res: Response): Promise<void> => {
  const status = req.query.status as string | undefined;
  const agentId = req.query.agent_id as string | undefined;
  const range = req.query.range as string | undefined;

  const conditions: any[] = [];
  if (status) conditions.push(eq(schema.callbacks.status, status as any));
  if (agentId) conditions.push(eq(schema.callbacks.agentId, agentId));

  const now = new Date();
  if (range === "today") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    conditions.push(gte(schema.callbacks.scheduledAt, start.toISOString()));
    conditions.push(lte(schema.callbacks.scheduledAt, end.toISOString()));
  } else if (range === "week") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(now);
    end.setDate(end.getDate() + 7);
    conditions.push(gte(schema.callbacks.scheduledAt, start.toISOString()));
    conditions.push(lte(schema.callbacks.scheduledAt, end.toISOString()));
  } else if (range === "overdue") {
    conditions.push(lte(schema.callbacks.scheduledAt, now.toISOString()));
    conditions.push(eq(schema.callbacks.status, "pending"));
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  // Join with leads to get lead name/phone
  const rows = await db
    .select({
      id: schema.callbacks.id,
      leadId: schema.callbacks.leadId,
      agentId: schema.callbacks.agentId,
      campaignId: schema.callbacks.campaignId,
      scheduledAt: schema.callbacks.scheduledAt,
      reason: schema.callbacks.reason,
      status: schema.callbacks.status,
      createdAt: schema.callbacks.createdAt,
      leadName: schema.leads.fullName,
      leadPhone: schema.leads.phone,
      leadEmail: schema.leads.email,
    })
    .from(schema.callbacks)
    .leftJoin(schema.leads, eq(schema.callbacks.leadId, schema.leads.id))
    .where(where)
    .orderBy(asc(schema.callbacks.scheduledAt))
    .limit(200);

  res.json({ callbacks: rows });
});

// PUT /api/callbacks/:id — update status (complete, cancel, reschedule)
router.put("/:id", async (req: Request, res: Response): Promise<void> => {
  const id = parseInt(req.params.id as string);
  const { status, scheduledAt, reason } = req.body;

  const updates: any = {};
  if (status) updates.status = status;
  if (scheduledAt) updates.scheduledAt = scheduledAt;
  if (reason !== undefined) updates.reason = reason;

  const [callback] = await db
    .update(schema.callbacks)
    .set(updates)
    .where(eq(schema.callbacks.id, id))
    .returning();

  res.json({ callback });
});

export default router;
