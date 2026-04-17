# Cassandra

Telemarketing Dialer System — A simple, scalable dialer for sales teams.

## Stack

- **Client:** React 18 + Vite + TypeScript + Tailwind CSS 4
- **Server:** Node.js + Express + TypeScript + Drizzle ORM
- **Database:** SQLite (via libsql) — production-ready for single-server deployment; swap to Postgres when scaling
- **Realtime:** Socket.IO for agent status & live dashboard updates
- **Auth:** JWT with bcrypt password hashing
- **Telephony:** Mock provider by default. Twilio hook-ready (see `server/src/routes/calls.ts`)

## Quick Start

### 1. Install

```bash
# From project root
npm install
cd server && npm install
cd ../client && npm install
```

### 2. Seed the database

```bash
cd server
npx tsx src/db/seed.ts
```

This creates:
- 3 demo users (admin, supervisor, agent) — all with password `cassandra123`
- 1 demo campaign with 5 leads and a sample script

### 3. Run both servers

From the project root:

```bash
npm run dev
```

This starts the server on port **3001** and the client on port **5173**. Open http://localhost:5173 and log in with `admin@cassandra.local` / `cassandra123`.

## Project Structure

```
cassandra/
├── client/                 React frontend
│   ├── src/
│   │   ├── components/     Reusable UI (Modal, Sidebar, TopBar, Toaster, CampaignSelect)
│   │   ├── hooks/          Custom hooks (useLiveStatus)
│   │   ├── lib/            API client, socket client
│   │   ├── pages/          Page-level components (10 pages)
│   │   └── stores/         Zustand stores (auth, toast)
│   └── vite.config.ts      Proxies /api and /socket.io to server
├── server/                 Express backend
│   ├── src/
│   │   ├── db/             Drizzle schema + seed
│   │   ├── middleware/     auth, roles
│   │   ├── routes/         10 REST routers (auth, campaigns, leads, calls,
│   │   │                   dispositions, callbacks, scripts, reports, users,
│   │   │                   settings, integrations, webhooks)
│   │   ├── socket/         Socket.IO setup + events
│   │   └── index.ts        Entry point
│   └── cassandra.db        SQLite database (gitignored)
├── CASSANDRA-BLUEPRINT.md  Product blueprint and roadmap
└── README.md               This file
```

## Features

- **Preview Dialer + Progressive Dialer** with call state machine
- **Mock telephony** — simulates ring/connect/hangup for development without Twilio
- **Lead management** with CSV import (auto column mapping), export, search, filters, bulk assign
- **Campaign management** with inline quick-create
- **Script editor** with sections (Opening, Qualification, Offer, Objections, Closing) + variable placeholders
- **Dispositions** — required outcome tagging after every call, with notes
- **Callback scheduling** with queue view, overdue indicators, reminders
- **Reports dashboard** — KPIs, agent leaderboard, disposition breakdown, CSV export
- **Agent management** — admin CRUD for users, roles (admin/supervisor/agent)
- **Settings** — company info, Twilio credentials, dialer behavior
- **Webhook integrations** — public endpoint for external systems to push leads in
- **Real-time status** — agent availability updates broadcast via Socket.IO
- **Toast notifications** — feedback for all user actions

## Default Seeded Logins

| Email | Password | Role |
|-------|----------|------|
| admin@cassandra.local | cassandra123 | admin |
| supervisor@cassandra.local | cassandra123 | supervisor |
| agent@cassandra.local | cassandra123 | agent |

## Environment Variables

Create `server/.env`:

```
PORT=3001
JWT_SECRET=change-me-to-a-random-secret
DATABASE_URL=./cassandra.db
CLIENT_URL=http://localhost:5173
```

## Webhook Example

After creating a webhook in **Integrations**, POST leads to the URL:

```bash
curl -X POST http://localhost:3001/api/webhooks/leads/1 \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "Jane Doe",
    "phone": "+1-555-0199",
    "email": "jane@example.com",
    "address": "123 Example St"
  }'
```

The lead appears immediately in the configured campaign's queue.

## Production Deployment

### Build

```bash
cd client && npm run build
cd ../server && npm run build
```

### Database

SQLite works for small teams (up to ~50 agents). For larger deployments, swap to Postgres:

1. Install `@libsql/client` already supports local files; for Postgres use `pg` + `drizzle-orm/node-postgres`
2. Update `server/src/db/index.ts` driver import
3. Update `server/drizzle.config.ts` dialect to `postgresql`

### Hosting

Recommended: **Railway**, **Render**, or **Fly.io** — all support Node + SQLite volumes.

Steps:
1. Push repo to GitHub
2. Create a new service pointing to the repo
3. Build command: `cd server && npm install && npm run build`
4. Start command: `cd server && npm start`
5. Serve the built client from a static host (Vercel/Netlify/Cloudflare Pages) with `/api` proxied to the server

### Twilio Integration

The codebase is already structured for Twilio. To enable real calls:

1. Add Twilio credentials in **Settings**
2. Replace the mock `setTimeout` in `client/src/pages/Dialer.tsx::startCall` with a Twilio Voice SDK integration
3. Update `server/src/routes/calls.ts` to call Twilio's REST API and handle status webhooks

## Roadmap

See [CASSANDRA-BLUEPRINT.md](CASSANDRA-BLUEPRINT.md) for the full product plan, including future features: Predictive Dialer, AI script branching, live call monitoring, SMS follow-ups, CRM integrations, and mobile agent app.

## License

Proprietary — Koumizen Inc.
