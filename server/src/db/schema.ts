import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

// ── Users ────────────────────────────────────────────────────────────
export const users = sqliteTable("users", {
  id: text("id").primaryKey(), // UUID
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  fullName: text("full_name").notNull(),
  role: text("role", { enum: ["admin", "supervisor", "agent"] })
    .notNull()
    .default("agent"),
  status: text("status", {
    enum: ["available", "on_call", "break", "offline"],
  })
    .notNull()
    .default("offline"),
  phoneExtension: text("phone_extension"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// ── Campaigns ────────────────────────────────────────────────────────
export const campaigns = sqliteTable("campaigns", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  description: text("description"),
  dialerMode: text("dialer_mode", {
    enum: ["preview", "progressive", "predictive"],
  })
    .notNull()
    .default("preview"),
  status: text("status", { enum: ["active", "paused", "completed"] })
    .notNull()
    .default("active"),
  createdBy: text("created_by").references(() => users.id),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// ── Leads ────────────────────────────────────────────────────────────
export const leads = sqliteTable("leads", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  campaignId: integer("campaign_id")
    .notNull()
    .references(() => campaigns.id),
  fullName: text("full_name").notNull(),
  phone: text("phone").notNull(),
  email: text("email"),
  address: text("address"),
  source: text("source").default("manual"), // csv_import, google_sheets, webhook, manual
  status: text("status", {
    enum: ["new", "contacted", "sold", "no_answer", "callback", "not_interested"],
  })
    .notNull()
    .default("new"),
  notes: text("notes"),
  assignedAgentId: text("assigned_agent_id").references(() => users.id),
  lastCallDate: text("last_call_date"),
  nextCallbackDate: text("next_callback_date"),
  extraData: text("extra_data"), // JSON string for flexible custom fields
  priority: integer("priority").notNull().default(0), // 0=normal, 1=high
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// ── Calls ────────────────────────────────────────────────────────────
export const calls = sqliteTable("calls", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  campaignId: integer("campaign_id")
    .notNull()
    .references(() => campaigns.id),
  leadId: integer("lead_id")
    .notNull()
    .references(() => leads.id),
  agentId: text("agent_id")
    .notNull()
    .references(() => users.id),
  twilioCallSid: text("twilio_call_sid"),
  direction: text("direction", { enum: ["outbound", "inbound"] })
    .notNull()
    .default("outbound"),
  startedAt: text("started_at"),
  endedAt: text("ended_at"),
  durationSeconds: integer("duration_seconds"),
  status: text("status", {
    enum: [
      "initiated",
      "ringing",
      "in_progress",
      "completed",
      "failed",
      "no_answer",
      "busy",
    ],
  })
    .notNull()
    .default("initiated"),
  createdAt: text("created_at").notNull(),
});

// ── Dispositions ─────────────────────────────────────────────────────
export const dispositions = sqliteTable("dispositions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  callId: integer("call_id")
    .notNull()
    .references(() => calls.id),
  leadId: integer("lead_id")
    .notNull()
    .references(() => leads.id),
  agentId: text("agent_id")
    .notNull()
    .references(() => users.id),
  outcome: text("outcome", {
    enum: ["sold", "not_interested", "callback", "no_answer", "contacted"],
  }).notNull(),
  notes: text("notes"),
  createdAt: text("created_at").notNull(),
});

// ── Callbacks ────────────────────────────────────────────────────────
export const callbacks = sqliteTable("callbacks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  leadId: integer("lead_id")
    .notNull()
    .references(() => leads.id),
  agentId: text("agent_id")
    .notNull()
    .references(() => users.id),
  campaignId: integer("campaign_id")
    .notNull()
    .references(() => campaigns.id),
  scheduledAt: text("scheduled_at").notNull(),
  reason: text("reason"),
  status: text("status", {
    enum: ["pending", "completed", "missed", "cancelled"],
  })
    .notNull()
    .default("pending"),
  completedCallId: integer("completed_call_id").references(() => calls.id),
  createdAt: text("created_at").notNull(),
});

// ── Scripts ──────────────────────────────────────────────────────────
export const scripts = sqliteTable("scripts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  campaignId: integer("campaign_id")
    .notNull()
    .references(() => campaigns.id),
  title: text("title").notNull(),
  sections: text("sections").notNull(), // JSON: { opening, qualification, offer, objections, closing }
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// ── Recordings ───────────────────────────────────────────────────────
export const recordings = sqliteTable("recordings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  callId: integer("call_id")
    .notNull()
    .references(() => calls.id),
  filePath: text("file_path").notNull(),
  durationSeconds: integer("duration_seconds"),
  fileSizeBytes: integer("file_size_bytes"),
  createdAt: text("created_at").notNull(),
});

// ── Integrations ─────────────────────────────────────────────────────
export const integrations = sqliteTable("integrations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  type: text("type").notNull(), // google_sheets, webhook, facebook, crm
  name: text("name").notNull(),
  config: text("config"), // JSON string (encrypted in production)
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  lastSyncAt: text("last_sync_at"),
  createdBy: text("created_by").references(() => users.id),
  createdAt: text("created_at").notNull(),
});

// ── Activity Logs ────────────────────────────────────────────────────
export const activityLogs = sqliteTable("activity_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: text("user_id").references(() => users.id),
  action: text("action").notNull(), // call_started, lead_imported, disposition_set, etc.
  entityType: text("entity_type"), // lead, call, campaign, etc.
  entityId: integer("entity_id"),
  metadata: text("metadata"), // JSON string
  createdAt: text("created_at").notNull(),
});
