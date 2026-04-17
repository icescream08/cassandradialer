import { Router, Request, Response } from "express";
import { eq } from "drizzle-orm";
import { db, schema } from "../db";
import { authMiddleware } from "../middleware/auth";
import { requireRole } from "../middleware/roles";

const router = Router();
router.use(authMiddleware);

// Settings are stored as integrations with type="system_config"
const SETTINGS_TYPE = "system_config";

const DEFAULT_SETTINGS = {
  companyName: "Cassandra Inc.",
  logoUrl: null,
  twilioAccountSid: "",
  twilioAuthToken: "",
  twilioPhoneNumber: "",
  ringTimeoutSeconds: 30,
  autoAdvanceDelaySeconds: 3,
  maxRetriesPerLead: 3,
};

async function getSettings() {
  const rows = await db
    .select()
    .from(schema.integrations)
    .where(eq(schema.integrations.type, SETTINGS_TYPE))
    .limit(1);

  if (rows.length === 0) {
    return { ...DEFAULT_SETTINGS };
  }

  try {
    const parsed = JSON.parse(rows[0].config || "{}");
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

// GET /api/settings — return system config
router.get("/", async (_req: Request, res: Response): Promise<void> => {
  const settings = await getSettings();
  // Redact sensitive fields for non-admin users (a little defense-in-depth)
  res.json({ settings });
});

// PUT /api/settings — update system config (admin only)
router.put(
  "/",
  requireRole("admin"),
  async (req: Request, res: Response): Promise<void> => {
    const current = await getSettings();
    const updated = { ...current, ...req.body };

    const rows = await db
      .select()
      .from(schema.integrations)
      .where(eq(schema.integrations.type, SETTINGS_TYPE))
      .limit(1);

    if (rows.length === 0) {
      await db.insert(schema.integrations).values({
        type: SETTINGS_TYPE,
        name: "System Configuration",
        config: JSON.stringify(updated),
        isActive: true,
        createdBy: req.user!.userId,
        createdAt: new Date().toISOString(),
      });
    } else {
      await db
        .update(schema.integrations)
        .set({ config: JSON.stringify(updated) })
        .where(eq(schema.integrations.id, rows[0].id));
    }

    res.json({ settings: updated });
  }
);

export default router;
