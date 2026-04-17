import "dotenv/config";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { hashSync } from "bcryptjs";
import { v4 as uuid } from "uuid";
import * as schema from "./schema";
import path from "path";

const dbPath = process.env.DATABASE_URL || path.join(__dirname, "../../cassandra.db");
const url = dbPath.startsWith("file:") ? dbPath : `file:${dbPath}`;

const client = createClient({ url });
const db = drizzle(client, { schema });

function now() {
  return new Date().toISOString();
}

async function seed() {
  console.log("Seeding database...");

  // Create tables
  await client.executeMultiple(`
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
  `);

  // Seed users
  const adminId = uuid();
  const supervisorId = uuid();
  const agentId = uuid();
  const passwordHash = hashSync("cassandra123", 10);

  await db.insert(schema.users).values([
    {
      id: adminId,
      email: "admin@cassandra.local",
      passwordHash,
      fullName: "Admin User",
      role: "admin",
      status: "offline",
      createdAt: now(),
      updatedAt: now(),
    },
    {
      id: supervisorId,
      email: "supervisor@cassandra.local",
      passwordHash,
      fullName: "Sarah Supervisor",
      role: "supervisor",
      status: "offline",
      createdAt: now(),
      updatedAt: now(),
    },
    {
      id: agentId,
      email: "agent@cassandra.local",
      passwordHash,
      fullName: "Alex Agent",
      role: "agent",
      status: "offline",
      createdAt: now(),
      updatedAt: now(),
    },
  ]);

  // Seed campaign
  const [campaign] = await db
    .insert(schema.campaigns)
    .values({
      name: "Demo Campaign",
      description: "Sample campaign for testing the dialer system",
      dialerMode: "preview",
      status: "active",
      createdBy: adminId,
      createdAt: now(),
      updatedAt: now(),
    })
    .returning();

  // Seed leads
  const sampleLeads = [
    { fullName: "John Smith", phone: "+1-555-0101", email: "john@example.com", address: "123 Main St, New York, NY" },
    { fullName: "Maria Garcia", phone: "+1-555-0102", email: "maria@example.com", address: "456 Oak Ave, Los Angeles, CA" },
    { fullName: "David Chen", phone: "+1-555-0103", email: "david@example.com", address: "789 Pine Rd, Chicago, IL" },
    { fullName: "Emma Wilson", phone: "+1-555-0104", email: "emma@example.com", address: "321 Elm St, Houston, TX" },
    { fullName: "James Brown", phone: "+1-555-0105", email: "james@example.com", address: "654 Cedar Ln, Phoenix, AZ" },
  ];

  for (const lead of sampleLeads) {
    await db.insert(schema.leads).values({
      campaignId: campaign.id,
      ...lead,
      source: "manual",
      status: "new",
      assignedAgentId: agentId,
      priority: 0,
      createdAt: now(),
      updatedAt: now(),
    });
  }

  // Seed a script
  await db.insert(schema.scripts).values({
    campaignId: campaign.id,
    title: "Default Sales Script",
    sections: JSON.stringify({
      opening:
        "Hi {lead_name}, this is {agent_name} calling from {company}. How are you today?",
      qualification:
        "I'm reaching out because we help businesses like yours save time and increase sales. Are you currently using any telemarketing tools?",
      offer:
        "We have a solution that can automate your outbound calling and increase your team's productivity by up to 3x. Would you like to hear more about how it works?",
      objections: [
        {
          objection: "Too expensive",
          response:
            "I understand budget is important. Our clients typically see ROI within the first month through increased call volume and conversion rates.",
        },
        {
          objection: "Not interested",
          response:
            "I appreciate your honesty. Many of our best clients felt the same way initially. Could I ask what solution you're currently using?",
        },
        {
          objection: "Already have a solution",
          response:
            "That's great that you're already investing in this area. How satisfied are you with your current results?",
        },
      ],
      closing:
        "Based on what you've shared, I think this would be a great fit. Would you like me to set up a quick demo for your team this week?",
    }),
    isActive: true,
    createdAt: now(),
    updatedAt: now(),
  });

  console.log("Seed complete!");
  console.log("  - 3 users (admin, supervisor, agent)");
  console.log("  - 1 campaign (Demo Campaign)");
  console.log("  - 5 leads");
  console.log("  - 1 script");
  console.log("");
  console.log("Login credentials:");
  console.log("  admin@cassandra.local / cassandra123");
  console.log("  supervisor@cassandra.local / cassandra123");
  console.log("  agent@cassandra.local / cassandra123");
}

seed().catch(console.error);
