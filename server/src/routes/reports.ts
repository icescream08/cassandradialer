import { Router, Request, Response } from "express";
import { eq, and, gte, lte, sql, desc } from "drizzle-orm";
import { db, schema } from "../db";
import { authMiddleware } from "../middleware/auth";

const router = Router();
router.use(authMiddleware);

// Build a date-range where clause for calls table
function dateRangeCondition(range: string) {
  const now = new Date();
  let start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (range === "week") {
    start.setDate(start.getDate() - 7);
  } else if (range === "month") {
    start.setDate(start.getDate() - 30);
  } else if (range === "all") {
    start = new Date(0);
  }
  // else: today (default)

  return gte(schema.calls.createdAt, start.toISOString());
}

// GET /api/reports/dashboard?campaign_id=1&range=today|week|month|all
router.get("/dashboard", async (req: Request, res: Response): Promise<void> => {
  const campaignId = req.query.campaign_id
    ? parseInt(req.query.campaign_id as string)
    : undefined;
  const range = (req.query.range as string) || "today";

  const conditions: any[] = [dateRangeCondition(range)];
  if (campaignId) conditions.push(eq(schema.calls.campaignId, campaignId));
  const where = and(...conditions);

  // Total calls
  const totalCallsRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(schema.calls)
    .where(where);
  const totalCalls = totalCallsRow[0]?.count || 0;

  // Disposition breakdown (join calls -> dispositions filtered by date range on calls.createdAt)
  const dispositionRows = await db
    .select({
      outcome: schema.dispositions.outcome,
      count: sql<number>`count(*)`,
    })
    .from(schema.dispositions)
    .innerJoin(schema.calls, eq(schema.dispositions.callId, schema.calls.id))
    .where(where)
    .groupBy(schema.dispositions.outcome);

  const dispositions: Record<string, number> = {};
  let sold = 0;
  let contacted = 0;
  let noAnswer = 0;
  let callback = 0;
  let notInterested = 0;
  for (const row of dispositionRows) {
    dispositions[row.outcome] = row.count;
    if (row.outcome === "sold") sold = row.count;
    if (row.outcome === "contacted") contacted = row.count;
    if (row.outcome === "no_answer") noAnswer = row.count;
    if (row.outcome === "callback") callback = row.count;
    if (row.outcome === "not_interested") notInterested = row.count;
  }

  // Total lead count (not date-filtered)
  const leadConditions: any[] = [];
  if (campaignId) leadConditions.push(eq(schema.leads.campaignId, campaignId));
  const leadCountRow = await db
    .select({ count: sql<number>`count(*)` })
    .from(schema.leads)
    .where(leadConditions.length > 0 ? and(...leadConditions) : undefined);
  const totalLeads = leadCountRow[0]?.count || 0;

  // Contact rate = (calls with disposition != no_answer) / total calls
  const contactedCount = totalCalls - noAnswer;
  const contactRate = totalCalls > 0 ? contactedCount / totalCalls : 0;
  // Conversion rate = sold / total calls
  const conversionRate = totalCalls > 0 ? sold / totalCalls : 0;

  // Avg call duration
  const durationRow = await db
    .select({
      avg: sql<number>`avg(duration_seconds)`,
    })
    .from(schema.calls)
    .where(where);
  const avgDurationSeconds = Math.round(durationRow[0]?.avg || 0);

  res.json({
    totalLeads,
    totalCalls,
    sold,
    contacted,
    noAnswer,
    callback,
    notInterested,
    contactRate,
    conversionRate,
    avgDurationSeconds,
    dispositions,
  });
});

// GET /api/reports/agents?campaign_id=1&range=today
router.get("/agents", async (req: Request, res: Response): Promise<void> => {
  const campaignId = req.query.campaign_id
    ? parseInt(req.query.campaign_id as string)
    : undefined;
  const range = (req.query.range as string) || "today";

  const conditions: any[] = [dateRangeCondition(range)];
  if (campaignId) conditions.push(eq(schema.calls.campaignId, campaignId));
  const where = and(...conditions);

  // Per-agent call counts
  const callStats = await db
    .select({
      agentId: schema.calls.agentId,
      totalCalls: sql<number>`count(*)`,
      avgDuration: sql<number>`avg(duration_seconds)`,
    })
    .from(schema.calls)
    .where(where)
    .groupBy(schema.calls.agentId);

  // Per-agent sold counts
  const soldStats = await db
    .select({
      agentId: schema.dispositions.agentId,
      sold: sql<number>`count(*)`,
    })
    .from(schema.dispositions)
    .innerJoin(schema.calls, eq(schema.dispositions.callId, schema.calls.id))
    .where(and(...conditions, eq(schema.dispositions.outcome, "sold")))
    .groupBy(schema.dispositions.agentId);

  // Get all users (agents + supervisors)
  const users = await db
    .select({
      id: schema.users.id,
      fullName: schema.users.fullName,
      role: schema.users.role,
    })
    .from(schema.users);

  const soldMap = new Map(soldStats.map((s) => [s.agentId, s.sold]));
  const callsMap = new Map(callStats.map((s) => [s.agentId, s]));

  const leaderboard = users.map((u) => {
    const calls = callsMap.get(u.id);
    const totalCalls = calls?.totalCalls || 0;
    const sold = soldMap.get(u.id) || 0;
    return {
      agentId: u.id,
      fullName: u.fullName,
      role: u.role,
      totalCalls,
      sold,
      conversionRate: totalCalls > 0 ? sold / totalCalls : 0,
      avgDuration: Math.round(calls?.avgDuration || 0),
    };
  });

  // Sort by sold desc, then totalCalls desc
  leaderboard.sort((a, b) => b.sold - a.sold || b.totalCalls - a.totalCalls);

  res.json({ leaderboard });
});

// GET /api/reports/activity?campaign_id=1&limit=20 — recent calls with lead names
router.get("/activity", async (req: Request, res: Response): Promise<void> => {
  const campaignId = req.query.campaign_id
    ? parseInt(req.query.campaign_id as string)
    : undefined;
  const limit = parseInt((req.query.limit as string) || "20");

  const conditions: any[] = [];
  if (campaignId) conditions.push(eq(schema.calls.campaignId, campaignId));
  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const rows = await db
    .select({
      id: schema.calls.id,
      createdAt: schema.calls.createdAt,
      durationSeconds: schema.calls.durationSeconds,
      status: schema.calls.status,
      leadName: schema.leads.fullName,
      agentName: schema.users.fullName,
      outcome: schema.dispositions.outcome,
    })
    .from(schema.calls)
    .leftJoin(schema.leads, eq(schema.calls.leadId, schema.leads.id))
    .leftJoin(schema.users, eq(schema.calls.agentId, schema.users.id))
    .leftJoin(schema.dispositions, eq(schema.dispositions.callId, schema.calls.id))
    .where(where)
    .orderBy(desc(schema.calls.id))
    .limit(limit);

  res.json({ activity: rows });
});

export default router;
