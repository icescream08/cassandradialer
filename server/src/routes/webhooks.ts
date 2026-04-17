import { Router, Request, Response } from "express";
import { eq } from "drizzle-orm";
import { db, schema } from "../db";

const router = Router();

// POST /api/webhooks/leads/:token — public endpoint to accept incoming leads
// Webhook URL format: /api/webhooks/leads/<integration_id>
router.post("/leads/:token", async (req: Request, res: Response): Promise<void> => {
  const integrationId = parseInt(req.params.token as string);

  const rows = await db
    .select()
    .from(schema.integrations)
    .where(eq(schema.integrations.id, integrationId))
    .limit(1);

  if (rows.length === 0 || !rows[0].isActive) {
    res.status(404).json({ error: "Webhook not found or inactive" });
    return;
  }

  const integration = rows[0];
  let config: any = {};
  try {
    config = JSON.parse(integration.config || "{}");
  } catch {}

  const campaignId = config.campaignId;
  if (!campaignId) {
    res.status(400).json({ error: "Webhook has no associated campaign" });
    return;
  }

  // Accept flexible payloads — map common field names
  const body = req.body || {};
  const fullName =
    body.fullName || body.full_name || body.name || "Unknown";
  const phone = body.phone || body.phone_number || body.tel;
  const email = body.email || body.mail;
  const address = body.address;

  if (!phone) {
    res.status(400).json({ error: "phone field is required" });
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
      source: "webhook",
      status: "new",
      extraData: JSON.stringify(body),
      priority: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    .returning();

  // Update last sync time
  await db
    .update(schema.integrations)
    .set({ lastSyncAt: new Date().toISOString() })
    .where(eq(schema.integrations.id, integrationId));

  res.status(201).json({ ok: true, leadId: lead.id });
});

export default router;
