import { Router, Request, Response } from "express";
import { eq } from "drizzle-orm";
import { db, schema } from "../db";
import { authMiddleware } from "../middleware/auth";

const router = Router();
router.use(authMiddleware);

// POST /api/dispositions — tag a call outcome
router.post("/", async (req: Request, res: Response): Promise<void> => {
  const { callId, leadId, outcome, notes, callbackDate, callbackReason } = req.body;
  const agentId = req.user!.userId;

  if (!callId || !leadId || !outcome) {
    res.status(400).json({ error: "callId, leadId, and outcome are required" });
    return;
  }

  // Save disposition
  const [disposition] = await db
    .insert(schema.dispositions)
    .values({
      callId,
      leadId,
      agentId,
      outcome,
      notes: notes || null,
      createdAt: new Date().toISOString(),
    })
    .returning();

  // Map disposition outcome to lead status
  const statusMap: Record<string, string> = {
    sold: "sold",
    not_interested: "not_interested",
    callback: "callback",
    no_answer: "no_answer",
    contacted: "contacted",
  };

  const leadUpdate: any = {
    status: statusMap[outcome] || "contacted",
    updatedAt: new Date().toISOString(),
  };

  if (notes) leadUpdate.notes = notes;

  // If callback, set next callback date on lead and create callback record
  if (outcome === "callback" && callbackDate) {
    leadUpdate.nextCallbackDate = callbackDate;
    leadUpdate.priority = 1; // High priority for callbacks

    // Find the campaign from the call
    const callRows = await db
      .select()
      .from(schema.calls)
      .where(eq(schema.calls.id, callId))
      .limit(1);

    if (callRows.length > 0) {
      await db.insert(schema.callbacks).values({
        leadId,
        agentId,
        campaignId: callRows[0].campaignId,
        scheduledAt: callbackDate,
        reason: callbackReason || notes || null,
        status: "pending",
        createdAt: new Date().toISOString(),
      });
    }
  }

  await db
    .update(schema.leads)
    .set(leadUpdate)
    .where(eq(schema.leads.id, leadId));

  res.status(201).json({ disposition });
});

export default router;
