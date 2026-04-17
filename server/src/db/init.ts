import { hashSync } from "bcryptjs";
import { v4 as uuid } from "uuid";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { sql } from "drizzle-orm";
import * as schema from "./schema";
import path from "path";

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'agent',
  status TEXT NOT NULL DEFAULT 'offline',
  phone_extension TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  dialer_mode TEXT NOT NULL DEFAULT 'preview',
  status TEXT NOT NULL DEFAULT 'active',
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL REFERENCES campaigns(id),
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  address TEXT,
  source TEXT DEFAULT 'manual',
  status TEXT NOT NULL DEFAULT 'new',
  notes TEXT,
  assigned_agent_id TEXT REFERENCES users(id),
  last_call_date TEXT,
  next_callback_date TEXT,
  extra_data TEXT,
  priority INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS calls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL REFERENCES campaigns(id),
  lead_id INTEGER NOT NULL REFERENCES leads(id),
  agent_id TEXT NOT NULL REFERENCES users(id),
  twilio_call_sid TEXT,
  direction TEXT NOT NULL DEFAULT 'outbound',
  started_at TEXT,
  ended_at TEXT,
  duration_seconds INTEGER,
  status TEXT NOT NULL DEFAULT 'initiated',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS dispositions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  call_id INTEGER NOT NULL REFERENCES calls(id),
  lead_id INTEGER NOT NULL REFERENCES leads(id),
  agent_id TEXT NOT NULL REFERENCES users(id),
  outcome TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS callbacks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id INTEGER NOT NULL REFERENCES leads(id),
  agent_id TEXT NOT NULL REFERENCES users(id),
  campaign_id INTEGER NOT NULL REFERENCES campaigns(id),
  scheduled_at TEXT NOT NULL,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  completed_call_id INTEGER REFERENCES calls(id),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS scripts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL REFERENCES campaigns(id),
  title TEXT NOT NULL,
  sections TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS recordings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  call_id INTEGER NOT NULL REFERENCES calls(id),
  file_path TEXT NOT NULL,
  duration_seconds INTEGER,
  file_size_bytes INTEGER,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS integrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  config TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  last_sync_at TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS activity_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT REFERENCES users(id),
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id INTEGER,
  metadata TEXT,
  created_at TEXT NOT NULL
);
`;

/**
 * Runs on server startup. Creates tables if missing, and seeds a default
 * admin user on first boot so the app is immediately usable.
 */
export async function initializeDatabase() {
  const dbPath =
    process.env.DATABASE_URL || path.join(__dirname, "../../cassandra.db");
  const url = dbPath.startsWith("file:") ? dbPath : `file:${dbPath}`;

  const client = createClient({ url });
  const db = drizzle(client, { schema });

  // Ensure schema exists
  await client.executeMultiple(SCHEMA_SQL);

  // Check if any users exist — if not, seed a default admin
  const countResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(schema.users);
  const userCount = countResult[0]?.count || 0;

  if (userCount === 0) {
    console.log("[db] No users found — seeding default admin account");

    const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@cassandra.local";
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || "cassandra123";
    const now = new Date().toISOString();

    await db.insert(schema.users).values({
      id: uuid(),
      email: adminEmail,
      passwordHash: hashSync(adminPassword, 10),
      fullName: "Admin",
      role: "admin",
      status: "offline",
      createdAt: now,
      updatedAt: now,
    });

    console.log(`[db] Seeded admin: ${adminEmail} / ${adminPassword}`);
    console.log(
      "[db] ⚠️  Change the admin password immediately via the Agents page"
    );
  } else {
    console.log(`[db] ${userCount} existing users — skipping seed`);
  }
}
