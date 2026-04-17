# CASSANDRA - Product Blueprint

> Telemarketing Dialer System | Koumizen Inc | April 2026

---

## 1. Product Summary

**Cassandra** is a telemarketing dialer system designed for small-to-mid sales teams. It replaces manual dialing with automated call workflows, guides agents through scripts during calls, tracks outcomes, schedules follow-ups, and gives managers real-time visibility into team performance.

**Core value proposition:** Make more calls, close more sales, waste less time.

**What exists today:** An Electron desktop app with React frontend, JSON file database, campaign-based lead management, CSV import/export, static scripts, product info, and AI-simulated mock calls via Claude API.

**What needs to happen:** Transform the prototype into a production-ready dialer with real telephony, multi-user support, proper database, call routing, dispositions, callbacks, reporting, and integrations.

---

## 2. MVP Scope vs Future Scope

### MVP (Build Now)

| Module | MVP Scope |
|--------|-----------|
| **Call Automation** | Preview Dialer + Progressive Dialer (auto-advance through list) |
| **Lead Management** | Full CRUD, CSV/Google Sheets import, status tracking, filtering, search |
| **Call Routing** | Simple round-robin assignment, agent availability status |
| **Script Display** | Static script panel beside lead details during call (Opening, Qualification, Offer, Objections, Closing) |
| **Call Recording** | Call log with metadata + recording placeholder (store file path/URL, mock with dummy data) |
| **Dispositions** | Required outcome tag after every call, with notes |
| **Callbacks** | Schedule callback date/time, callback queue on dashboard |
| **Reporting** | Total calls, contact rate, conversion rate, sales per agent, daily/weekly summary |
| **Integrations** | CSV import/export, Google Sheets import, webhook endpoint for inbound leads |
| **Auth** | Simple login with roles (admin, supervisor, agent) |

### Future (Build Later)

| Feature | Notes |
|---------|-------|
| Predictive Dialer | Multi-line calling, answered-call routing to free agents |
| AI Script Branching | Dynamic scripts that change based on customer response |
| Live Call Monitoring | Supervisor listens in real-time, whisper mode |
| AI Call Summaries | Auto-generate call notes from recordings |
| SMS Follow-ups | Send texts after calls |
| Facebook/Messenger Leads | Auto-import leads from Meta |
| Full CRM Integration | Salesforce, HubSpot connectors |
| n8n Automation | Workflow triggers on call outcomes |
| Mobile Agent App | PWA or native mobile for field agents |
| Multi-tenant | Separate organizations on one instance |
| VoIP Softphone Embedded | In-app calling without external phone |

---

## 3. Recommended Tech Stack

### Architecture Decision: Web App (not Electron)

The existing prototype is Electron-based with a JSON file database. For a multi-user dialer system, we **must** move to a web app architecture. Reasons:
- Multiple agents need simultaneous access
- Managers need dashboards accessible from any device
- Telephony APIs (Twilio) require a server
- Real-time call routing needs a backend
- Data must be centralized, not per-machine

The existing React code (components, styles, routing) can be reused in the new web app with minimal changes.

### Stack

| Layer | Choice | Why |
|-------|--------|-----|
| **Frontend** | React 18 + Vite + TypeScript | Already in use, fast, huge ecosystem |
| **UI Framework** | Tailwind CSS + shadcn/ui | Fast to build, professional look, zero design overhead |
| **State** | Zustand | Simpler than Redux, perfect for this scale |
| **Backend** | Node.js + Express + TypeScript | Same language as frontend, fast to build, good Twilio SDK |
| **Database** | PostgreSQL | Reliable, free, handles reporting queries well, scales |
| **ORM** | Drizzle ORM | Type-safe, lightweight, great DX with PostgreSQL |
| **Auth** | Lucia Auth (or simple JWT) | Lightweight, session-based, role support |
| **Real-time** | Socket.IO | Agent status updates, call notifications, live dashboard |
| **Telephony** | Twilio Voice SDK | Industry standard, pay-per-use, free trial credits, great docs |
| **File Storage** | Local filesystem (MVP) / S3 later | Call recordings storage |
| **Deployment** | Railway or Render (free tier) | Simple, cheap, PostgreSQL included |
| **Monorepo** | Single repo, `/client` + `/server` | Simple, no overhead |

### Cost Estimate (MVP)

| Service | Cost |
|---------|------|
| Railway/Render hosting | Free tier -> ~$5-10/mo |
| PostgreSQL (Railway) | Included in free tier |
| Twilio Voice | ~$0.013/min outbound, $1/mo per phone number |
| Domain | ~$12/year |
| **Total MVP** | **~$10-20/mo + per-minute calling** |

---

## 4. System Architecture

```
                    +------------------+
                    |   React Client   |
                    |   (Vite + TS)    |
                    +--------+---------+
                             |
                    HTTP / WebSocket
                             |
                    +--------+---------+
                    |  Express Server   |
                    |  (Node.js + TS)   |
                    +--------+---------+
                             |
              +--------------+--------------+
              |              |              |
     +--------+---+  +------+------+  +----+-------+
     | PostgreSQL  |  | Twilio API  |  | Socket.IO  |
     | (Drizzle)   |  | (Voice SDK) |  | (Realtime) |
     +-------------+  +-------------+  +------------+
              |
     +--------+---+
     | File Store  |
     | (Recordings)|
     +-------------+
```

### Request Flow
1. Agent opens Cassandra in browser -> React app loads
2. Agent logs in -> JWT token issued, role assigned
3. Agent sets status to "Available" -> Socket.IO broadcasts to server
4. Supervisor starts campaign -> Server begins Progressive Dialer loop
5. Server picks next lead -> Sends to available agent via Socket.IO
6. Agent reviews lead (Preview mode) or call auto-starts (Progressive mode)
7. Server initiates Twilio call -> Connects agent to lead
8. Script panel shows beside lead info
9. Call ends -> Agent selects disposition (required)
10. If "Callback" -> Agent sets callback date/time
11. Server logs call, updates lead status, advances to next lead
12. Dashboard updates in real-time via Socket.IO

---

## 5. Database Schema

### Table: `users`
Primary auth and identity table for all system users.

| Field | Type | Notes |
|-------|------|-------|
| id | uuid | PK, auto-generated |
| email | varchar(255) | Unique, required |
| password_hash | varchar(255) | bcrypt hashed |
| full_name | varchar(255) | Display name |
| role | enum('admin','supervisor','agent') | Access level |
| status | enum('available','on_call','break','offline') | Current availability |
| phone_extension | varchar(50) | Agent's Twilio extension or SIP |
| created_at | timestamp | |
| updated_at | timestamp | |

### Table: `campaigns`
Groups leads, scripts, and calls into organized outreach efforts.

| Field | Type | Notes |
|-------|------|-------|
| id | serial | PK |
| name | varchar(255) | Campaign name |
| description | text | Optional |
| dialer_mode | enum('preview','progressive','predictive') | Default: 'preview' |
| status | enum('active','paused','completed') | |
| created_by | uuid | FK -> users.id |
| created_at | timestamp | |
| updated_at | timestamp | |

### Table: `leads`
All contact records that agents will call.

| Field | Type | Notes |
|-------|------|-------|
| id | serial | PK |
| campaign_id | int | FK -> campaigns.id |
| full_name | varchar(255) | |
| phone | varchar(50) | Required |
| email | varchar(255) | Optional |
| address | text | Optional |
| source | varchar(100) | e.g. 'csv_import', 'google_sheets', 'facebook', 'manual' |
| status | enum('new','contacted','sold','no_answer','callback','not_interested') | Default: 'new' |
| notes | text | |
| assigned_agent_id | uuid | FK -> users.id, nullable |
| last_call_date | timestamp | |
| next_callback_date | timestamp | |
| extra_data | jsonb | Flexible field for custom data from imports |
| priority | int | 0=normal, 1=high (callbacks get high) |
| created_at | timestamp | |
| updated_at | timestamp | |

**Indexes:** campaign_id, status, assigned_agent_id, next_callback_date

### Table: `calls`
Every call attempt, successful or not.

| Field | Type | Notes |
|-------|------|-------|
| id | serial | PK |
| campaign_id | int | FK -> campaigns.id |
| lead_id | int | FK -> leads.id |
| agent_id | uuid | FK -> users.id |
| twilio_call_sid | varchar(100) | Twilio's call identifier |
| direction | enum('outbound','inbound') | Default: 'outbound' |
| started_at | timestamp | When call connected |
| ended_at | timestamp | When call ended |
| duration_seconds | int | Computed |
| status | enum('initiated','ringing','in_progress','completed','failed','no_answer','busy') | |
| created_at | timestamp | |

### Table: `dispositions`
Outcome tagged by agent after each call.

| Field | Type | Notes |
|-------|------|-------|
| id | serial | PK |
| call_id | int | FK -> calls.id, unique (one disposition per call) |
| lead_id | int | FK -> leads.id |
| agent_id | uuid | FK -> users.id |
| outcome | enum('sold','not_interested','callback','no_answer','contacted') | Required |
| notes | text | Agent notes about the call |
| created_at | timestamp | |

### Table: `callbacks`
Scheduled follow-up calls.

| Field | Type | Notes |
|-------|------|-------|
| id | serial | PK |
| lead_id | int | FK -> leads.id |
| agent_id | uuid | FK -> users.id (who should call back) |
| campaign_id | int | FK -> campaigns.id |
| scheduled_at | timestamp | When to call back |
| reason | text | Why callback was scheduled |
| status | enum('pending','completed','missed','cancelled') | Default: 'pending' |
| completed_call_id | int | FK -> calls.id, nullable (filled when callback is done) |
| created_at | timestamp | |

**Index:** scheduled_at, status, agent_id

### Table: `scripts`
Call scripts organized by section.

| Field | Type | Notes |
|-------|------|-------|
| id | serial | PK |
| campaign_id | int | FK -> campaigns.id |
| title | varchar(255) | Script name |
| sections | jsonb | `{opening, qualification, offer, objections, closing}` |
| is_active | boolean | Only one active per campaign |
| created_at | timestamp | |
| updated_at | timestamp | |

**sections JSONB structure:**
```json
{
  "opening": "Hi, this is {agent_name} from {company}...",
  "qualification": "Are you currently looking for...?",
  "offer": "We have a special offer...",
  "objections": [
    { "objection": "Too expensive", "response": "I understand, but..." },
    { "objection": "Not interested", "response": "Many of our customers felt the same..." }
  ],
  "closing": "So to confirm your order..."
}
```

### Table: `recordings`
Call recording file references.

| Field | Type | Notes |
|-------|------|-------|
| id | serial | PK |
| call_id | int | FK -> calls.id, unique |
| file_path | varchar(500) | Local path or S3 URL |
| duration_seconds | int | |
| file_size_bytes | bigint | |
| created_at | timestamp | |

### Table: `integrations`
Connected external services.

| Field | Type | Notes |
|-------|------|-------|
| id | serial | PK |
| type | varchar(50) | 'google_sheets', 'webhook', 'facebook', 'crm' |
| name | varchar(255) | User-friendly name |
| config | jsonb | Encrypted connection details |
| is_active | boolean | |
| last_sync_at | timestamp | |
| created_by | uuid | FK -> users.id |
| created_at | timestamp | |

### Table: `activity_logs`
Audit trail for all significant actions.

| Field | Type | Notes |
|-------|------|-------|
| id | serial | PK |
| user_id | uuid | FK -> users.id |
| action | varchar(100) | e.g. 'call_started', 'lead_imported', 'disposition_set' |
| entity_type | varchar(50) | 'lead', 'call', 'campaign', etc. |
| entity_id | int | ID of the affected record |
| metadata | jsonb | Additional context |
| created_at | timestamp | |

**Index:** user_id, action, created_at

### Key Relationships
```
users (1) --- (N) calls
users (1) --- (N) leads (via assigned_agent_id)
campaigns (1) --- (N) leads
campaigns (1) --- (N) calls
campaigns (1) --- (N) scripts
leads (1) --- (N) calls
leads (1) --- (N) callbacks
calls (1) --- (1) dispositions
calls (1) --- (0..1) recordings
```

---

## 6. Core Pages and UI Components

### 6.1 Login Page
**Purpose:** Authenticate users and route to role-appropriate dashboard.
**Components:** Email/password form, logo, error messages.
**Actions:** Login, "forgot password" link.

### 6.2 Dashboard
**Purpose:** At-a-glance performance overview for the current campaign.
**Components:**
- Campaign selector dropdown
- Stat cards: Total Calls, Contact Rate, Conversion Rate, Sales Today
- Agent status board (who's available, on call, on break)
- Due Callbacks list (upcoming in next 2 hours)
- Today's activity feed (recent calls, recent sales)
- Quick-start button to begin dialing session

**Actions:** Select campaign, start dialing, click into callback, view agent status.

### 6.3 Leads Page
**Purpose:** Manage all leads for a campaign.
**Components:**
- Lead table with columns: Name, Phone, Status, Source, Assigned Agent, Last Call, Next Callback
- Search bar and status filters
- Import button (CSV upload + Google Sheets)
- Export button (CSV download)
- Add Lead form (manual entry)
- Bulk actions: Assign to Agent, Change Status, Delete

**Actions:** Import, export, search, filter, add, edit, assign, bulk update.

### 6.4 Dialer Screen
**Purpose:** The main calling interface for agents. This is where agents spend 90% of their time.
**Components:**
- **Left panel:** Lead info card (name, phone, address, history, notes)
- **Center panel:** Call controls (call button, hang up, mute, hold, timer) + disposition form
- **Right panel:** Script display (tabbed: Opening > Qualification > Offer > Objections > Closing)
- **Bottom bar:** Next lead preview, callback reminder banner

**Actions:** Start call, end call, select disposition (required), add notes, schedule callback, skip lead, advance to next.

### 6.5 Callback Queue
**Purpose:** View and manage all scheduled callbacks.
**Components:**
- Table: Lead Name, Phone, Scheduled Time, Assigned Agent, Reason, Status
- Filters: Today, This Week, Overdue, My Callbacks
- One-click "Call Now" button

**Actions:** Call lead, reschedule, mark as completed, cancel.

### 6.6 Reports Page
**Purpose:** Performance analytics for supervisors and managers.
**Components:**
- Date range picker
- KPI cards: Total Calls, Contact Rate, Conversion Rate, Avg Call Duration
- Agent leaderboard table (calls, contacts, sales, conversion %)
- Disposition breakdown chart (pie or bar)
- Daily trend chart (calls per day over time)
- Campaign comparison table

**Actions:** Filter by date, campaign, agent. Export report as CSV.

### 6.7 Agent Management
**Purpose:** Admin/supervisor page to manage team members.
**Components:**
- Agent list table: Name, Email, Role, Status, Calls Today, Sales Today
- Add/edit agent form
- Agent detail view with performance stats
- Role assignment dropdown

**Actions:** Add agent, edit agent, deactivate agent, change role.

### 6.8 Scripts Page
**Purpose:** Create and edit call scripts per campaign.
**Components:**
- Script editor with section tabs (Opening, Qualification, Offer, Objections, Closing)
- Objection handler builder (objection + response pairs)
- Preview mode (read-only view as agent would see it)
- Variable placeholders: `{agent_name}`, `{lead_name}`, `{company}`

**Actions:** Create script, edit sections, add objections, activate script.

### 6.9 Settings Page
**Purpose:** System configuration.
**Components:**
- Company info (name, logo)
- Twilio configuration (Account SID, Auth Token, Phone Number)
- Dialer settings (ring timeout, max attempts per lead, auto-advance delay)
- User profile settings
- Disposition options management

**Actions:** Update settings, test Twilio connection, upload logo.

### 6.10 Integrations Page
**Purpose:** Connect external data sources.
**Components:**
- Google Sheets connector (OAuth + sheet URL)
- Webhook URL display (for inbound leads)
- Import history log
- Connector status indicators (connected/disconnected)

**Actions:** Connect Google Sheets, copy webhook URL, trigger manual sync, view import history.

---

## 7. User Flows

### 7.1 Importing Leads
```
Manager clicks "Leads" -> clicks "Import" button
  -> Selects source: CSV Upload or Google Sheets
  -> CSV: Drags file or browses, sees column mapping preview
  -> Google Sheets: Pastes sheet URL, selects sheet/tab
  -> Maps columns: Name, Phone, Email, Address (auto-detected if headers match)
  -> Selects target campaign
  -> Clicks "Import" -> sees count of imported leads
  -> Leads appear in table with status "New"
```

### 7.2 Assigning Leads
```
Supervisor opens Leads page -> filters by "New" status
  -> Selects leads (checkbox) -> clicks "Assign"
  -> Picks agent(s) from dropdown
  -> Distribution: "Evenly" (round-robin) or "All to one agent"
  -> Clicks "Assign" -> leads update with assigned_agent_id
```

### 7.3 Starting a Call (Preview Mode)
```
Agent clicks "Start Dialing" on Dashboard
  -> Dialer screen loads with first assigned lead
  -> Agent sees lead info (left panel) + script (right panel)
  -> Agent reviews info, clicks "Call" button
  -> Server initiates Twilio call: calls agent's phone first, then bridges to lead
  -> Timer starts, call status shows "In Progress"
  -> Agent follows script sections
  -> Call ends (agent hangs up or lead hangs up)
  -> Disposition form appears (REQUIRED - cannot skip)
  -> Agent selects outcome + adds notes
  -> If "Callback": date/time picker appears
  -> Agent clicks "Submit" -> next lead loads automatically
```

### 7.4 Starting a Call (Progressive Mode)
```
Same as Preview, except:
  -> System auto-dials after 3-second preview
  -> Agent does not click "Call" - it's automatic
  -> If no answer within ring timeout (30s), auto-disposition "No Answer" and advance
```

### 7.5 Showing Script
```
During active call:
  -> Script panel shows on right side of dialer screen
  -> Sections displayed as tabs: Opening | Qualification | Offer | Objections | Closing
  -> Agent clicks through sections as conversation progresses
  -> Objections section shows common objections with suggested responses
  -> Variables like {lead_name} are auto-replaced with actual lead data
```

### 7.6 Tagging Disposition
```
Call ends -> Disposition panel slides in or highlights
  -> Agent MUST select one: Sold / Not Interested / Callback / No Answer / Contacted
  -> Notes textarea available (optional but encouraged)
  -> "Submit" button only enabled when outcome selected
  -> On submit:
    - Disposition saved to database
    - Lead status updated to match
    - If "Callback": callback scheduling form appears
    - Dashboard stats update in real-time
    - Next lead loads
```

### 7.7 Scheduling Callback
```
Agent selects "Callback" disposition
  -> Calendar/time picker appears
  -> Agent selects date + time
  -> Optional: adds reason for callback ("asked to call after 3pm", "checking with spouse")
  -> Clicks "Schedule"
  -> Callback created in database
  -> Lead priority set to high
  -> Callback appears in agent's callback queue
  -> When callback time arrives: notification appears on agent's dialer screen
```

### 7.8 Viewing Reports
```
Manager clicks "Reports"
  -> Default view: today's stats for all campaigns
  -> Selects date range (today, this week, this month, custom)
  -> Selects campaign (or "All")
  -> Dashboard shows:
    - KPI cards with trend arrows
    - Agent leaderboard ranked by conversion rate
    - Disposition breakdown chart
    - Calls-per-day trend line
  -> Can click agent name to see individual detail
  -> "Export" button downloads report as CSV
```

---

## 8. Step-by-Step Build Roadmap

### Phase 1: Foundation (Week 1-2)
**Goal:** New web app scaffold, database, auth, basic layout.

1. Initialize monorepo: `/client` (Vite + React + TS) and `/server` (Express + TS)
2. Set up PostgreSQL + Drizzle ORM
3. Define all database tables and run migrations
4. Implement auth: register, login, JWT, role middleware
5. Build app shell: sidebar nav, routing, responsive layout
6. Seed data: demo users (admin, supervisor, agent)
7. Deploy to Railway (or run locally with docker-compose)

**Deliverable:** Logged-in users see empty dashboard with navigation.

### Phase 2: Leads + Dialer (Week 3-4)
**Goal:** Full lead management and basic Preview Dialer.

1. Build Leads page: table, search, filters, CRUD
2. CSV import with column mapping
3. Manual lead entry form
4. Lead assignment (manual + round-robin)
5. Build Dialer Screen layout (3-panel: lead info, controls, script)
6. Implement Preview Dialer flow (show lead -> agent clicks call)
7. Twilio integration: outbound call initiation, call status webhooks
8. Call timer, mute, hang up controls
9. Progressive Dialer (auto-advance with configurable delay)

**Deliverable:** Agent can import leads and make real calls through the dialer.

### Phase 3: Scripts + Dispositions (Week 5)
**Goal:** Script management and call outcome tracking.

1. Build Script editor (section-based: Opening, Qualification, Offer, Objections, Closing)
2. Script display panel on Dialer Screen
3. Variable replacement in scripts ({lead_name}, {agent_name}, etc.)
4. Disposition form (required after every call)
5. Disposition saves to database, updates lead status
6. Call logging (start time, end time, duration, Twilio SID)

**Deliverable:** Complete call cycle: see lead -> call -> follow script -> tag outcome.

### Phase 4: Callbacks + Reporting (Week 6-7)
**Goal:** Follow-up scheduling and performance dashboards.

1. Callback scheduling form (date/time picker + reason)
2. Callback Queue page with filters
3. Callback notifications/reminders on Dialer Screen
4. Dashboard KPI cards (total calls, contact rate, conversion rate)
5. Agent leaderboard table
6. Disposition breakdown chart
7. Daily trend chart
8. Date range and campaign filters
9. Report export (CSV)

**Deliverable:** Managers can track performance. Agents get callback reminders.

### Phase 5: Integrations (Week 8)
**Goal:** External data connections.

1. Google Sheets import (OAuth or API key + sheet URL)
2. Webhook endpoint for inbound leads (POST /api/webhooks/leads)
3. CSV export with filters
4. Recording module scaffold (file path storage, playback UI placeholder)
5. Integration management page

**Deliverable:** Leads flow in from Google Sheets and webhooks.

### Phase 6: Polish + Deploy (Week 9-10)
**Goal:** Production-ready MVP.

1. Real-time updates via Socket.IO (agent status, dashboard stats)
2. Agent management page (add/edit/deactivate)
3. Settings page (Twilio config, company branding, dialer settings)
4. Activity logging (audit trail)
5. Error handling and loading states everywhere
6. UI polish: consistent spacing, responsive tweaks, empty states
7. Security hardening: rate limiting, input sanitization, CORS
8. Production deployment with environment variables
9. README and basic admin documentation

**Deliverable:** Production Cassandra MVP ready for first sales team.

---

## 9. Claude Code Task Breakdown

These are concrete implementation tasks, ordered for sequential execution.

### Phase 1 Tasks

```
TASK 1.1: Initialize project structure
- Create /client (Vite + React + TypeScript + Tailwind + shadcn/ui)
- Create /server (Express + TypeScript)
- Shared tsconfig, package.json scripts
- .env.example for both

TASK 1.2: Database setup
- Install Drizzle ORM + postgres driver
- Create schema file with ALL tables (users, campaigns, leads, calls,
  dispositions, callbacks, scripts, recordings, integrations, activity_logs)
- Generate and run migrations
- Create seed script with demo data

TASK 1.3: Auth system
- POST /api/auth/register (admin only can create users)
- POST /api/auth/login -> returns JWT + user info
- JWT middleware for protected routes
- Role middleware (admin, supervisor, agent)
- GET /api/auth/me -> current user

TASK 1.4: App shell
- Sidebar navigation component
- Top bar with user info and logout
- React Router setup for all pages
- Role-based route guards
- Layout component with responsive sidebar
```

### Phase 2 Tasks

```
TASK 2.1: Leads API
- GET /api/leads?campaign_id=X&status=Y&search=Z (paginated)
- POST /api/leads (single create)
- PUT /api/leads/:id (update)
- DELETE /api/leads/:id
- POST /api/leads/bulk-assign

TASK 2.2: Leads page UI
- DataTable component with sorting, filtering, pagination
- Search bar with debounced input
- Status filter tabs (All, New, Contacted, Sold, etc.)
- Add Lead modal form
- Edit Lead modal form
- Bulk select + assign dropdown

TASK 2.3: CSV import
- POST /api/leads/import (multipart CSV upload)
- Server: parse CSV, detect columns, validate phone numbers
- Client: upload modal with column mapping step + preview
- Import progress indicator

TASK 2.4: Campaign management
- GET /api/campaigns, POST /api/campaigns, PUT /api/campaigns/:id
- Campaign selector component (reusable across pages)
- Campaign create/edit modal

TASK 2.5: Dialer screen layout
- Three-panel layout: Lead Info | Call Controls | Script
- Lead info card component (name, phone, status, history, notes)
- Call control buttons (Call, Hang Up, Mute, Hold)
- Call timer component
- Next lead preview bar

TASK 2.6: Twilio integration
- Install twilio SDK on server
- POST /api/calls/initiate (creates Twilio call)
- Twilio status callback webhook (POST /api/webhooks/twilio/status)
- Call state machine: initiated -> ringing -> in_progress -> completed
- TwiML endpoint for call bridging

TASK 2.7: Preview Dialer logic
- Agent queue: fetch assigned leads with status 'new' for campaign
- Show current lead, wait for agent to click "Call"
- On call end: show disposition form
- On disposition submit: advance to next lead
- Socket.IO: emit call status updates to dashboard

TASK 2.8: Progressive Dialer logic
- Same queue as Preview, but auto-call after configurable delay (3-5s)
- Auto-disposition "No Answer" after ring timeout
- Skip and advance controls
- Pause/resume campaign dialing
```

### Phase 3 Tasks

```
TASK 3.1: Scripts API + UI
- GET /api/scripts?campaign_id=X
- POST /api/scripts, PUT /api/scripts/:id
- Script editor page with section tabs
- Rich text or markdown for each section
- Objection handler builder (add/remove pairs)
- Variable placeholder support

TASK 3.2: Script display on Dialer
- Script panel component (right side of dialer)
- Tab navigation for sections
- Variable replacement engine ({lead_name} -> actual name)
- Objection quick-reference accordion

TASK 3.3: Dispositions
- POST /api/dispositions (create after call)
- Disposition form component (required, blocks next lead)
- Outcome radio buttons + notes textarea
- Updates lead status automatically
- Updates lead.last_call_date

TASK 3.4: Call logging
- Save call record on initiation (calls table)
- Update duration and status on completion (via Twilio webhook)
- Link disposition to call record
- Call history on lead detail view
```

### Phase 4 Tasks

```
TASK 4.1: Callback scheduling
- POST /api/callbacks (schedule)
- PUT /api/callbacks/:id (reschedule, complete, cancel)
- Date/time picker component on disposition form
- Auto-create callback when disposition = "Callback"

TASK 4.2: Callback Queue page
- GET /api/callbacks?agent_id=X&status=pending&date_range=today
- Table with filters: Today, This Week, Overdue, My Callbacks
- "Call Now" button -> opens Dialer with that lead loaded
- Overdue callbacks highlighted in red

TASK 4.3: Callback reminders
- Socket.IO: push notification when callback is due (within 15 min)
- Banner on Dialer screen for upcoming callbacks
- Badge count on sidebar nav

TASK 4.4: Dashboard stats
- GET /api/reports/dashboard?campaign_id=X&date=today
- KPI computation: total calls, unique contacts, conversions, contact rate, conversion rate
- Stat card components with trend indicators

TASK 4.5: Agent leaderboard
- GET /api/reports/agents?campaign_id=X&date_range=today
- Table: Agent, Calls, Contacts, Sales, Conversion %, Avg Duration
- Sortable columns
- Highlight top performer

TASK 4.6: Charts
- Disposition breakdown (pie chart)
- Daily calls trend (line chart)
- Use Recharts or Chart.js (lightweight)
- Date range picker component

TASK 4.7: Report export
- GET /api/reports/export?format=csv&...
- Server generates CSV from report query
- Client triggers download
```

### Phase 5 Tasks

```
TASK 5.1: Google Sheets import
- OAuth2 flow or service account for Google Sheets API
- POST /api/integrations/google-sheets/connect
- GET /api/integrations/google-sheets/sheets (list sheets)
- POST /api/integrations/google-sheets/import (fetch + map + import)
- UI: sheet URL input, tab selector, column mapping, import button

TASK 5.2: Webhook endpoint
- POST /api/webhooks/leads (accepts JSON payload)
- Validate required fields (phone at minimum)
- Auto-assign to campaign based on webhook config
- Return lead ID in response
- Webhook secret for basic auth
- Log incoming webhooks in integrations page

TASK 5.3: Recordings module
- recordings table already exists
- Store Twilio recording URL or download and store locally
- Playback UI component (audio player)
- Recording list on call detail view
- Manager view: all recordings with filters
```

### Phase 6 Tasks

```
TASK 6.1: Real-time with Socket.IO
- Agent status broadcasts (available/on_call/break/offline)
- Dashboard live updates (new call, new sale)
- Callback reminder push notifications
- Active call count display

TASK 6.2: Agent management page
- User CRUD (admin only)
- Role assignment
- Agent performance summary card
- Activate/deactivate agent

TASK 6.3: Settings page
- Company settings (name, logo upload)
- Twilio credentials form with "Test Connection" button
- Dialer config (ring timeout, max retries, auto-advance delay)
- Disposition options management (add/remove custom outcomes)

TASK 6.4: Activity logging
- Middleware that logs significant actions
- Activity feed on dashboard
- Admin audit log page (filterable)

TASK 6.5: Polish
- Loading skeletons for all data tables
- Empty state illustrations
- Error boundaries with retry
- Toast notifications for actions
- Consistent spacing and typography audit
- Mobile-responsive sidebar (collapse to icons)

TASK 6.6: Security + deployment
- Rate limiting on auth endpoints
- Input sanitization (XSS prevention)
- CORS configuration
- Environment variable validation on startup
- Dockerfile or Railway/Render config
- Database backup strategy notes
```

---

## 10. Risks / Complexity Notes

| Risk | Severity | Mitigation |
|------|----------|------------|
| **Twilio complexity** | Medium | Start with basic outbound calls. Mock Twilio in dev with a fake dialer that simulates ring/answer/hangup. Integrate real Twilio only in Phase 2. |
| **Real-time sync** | Medium | Socket.IO is well-understood. Start simple: broadcast agent status changes. Don't over-engineer the event system. |
| **Predictive Dialer** | High | Defer entirely. Preview + Progressive cover 90% of small team needs. Predictive requires concurrent call management, answer detection, and complex routing. Build it only after MVP proves value. |
| **Call recording storage** | Low | Store Twilio recording URLs directly. Don't download/host recordings yourself in MVP. Twilio keeps them for you. |
| **Google Sheets OAuth** | Medium | Google OAuth setup is annoying but well-documented. Alternative: use Google Sheets API with a service account key (simpler, no user OAuth flow). |
| **Migration from Electron** | Low | The React components can be reused almost as-is. The JSON database data can be migrated with a simple script. Main loss is offline capability (acceptable for a team tool). |
| **Scale** | Low for MVP | PostgreSQL + single Express server handles 10-50 agents easily. Worry about scale only if you get there. |
| **Phone number compliance** | Medium | Twilio handles TCPA/DNC basics, but you should add a DNC (Do Not Call) list feature eventually. Not needed for MVP if calling warm leads. |

### What to Mock First
- **Twilio calls:** Build a `MockTelephonyProvider` that simulates call states with timers. Swap in real Twilio when ready.
- **Call recordings:** Just store a placeholder URL and duration. Real recordings come free with Twilio.
- **Google Sheets:** Start with CSV import only. Google Sheets is the same data, different transport.
- **Reporting charts:** Start with numbers-only tables. Add charts in polish phase.

---

## 11. Recommended Next Step

**Start with Task 1.1: Initialize the new web app project structure.**

Here's exactly what to do:

1. Create the new project scaffold alongside the existing Electron code (we'll keep the old code as reference)
2. Set up `/client` with Vite + React + TypeScript + Tailwind + shadcn/ui
3. Set up `/server` with Express + TypeScript + Drizzle + PostgreSQL
4. Get both running with `npm run dev`
5. Then move to Task 1.2 (database schema) immediately after

The existing Electron prototype has proven the concept. The new web version will reuse the design patterns (sidebar, campaign picker, lead tables) but on a proper multi-user architecture.

**Say "Let's start building" and I'll begin scaffolding the project.**

---

## Appendix: Folder Structure

```
cassandra/
├── client/                    # React frontend
│   ├── public/
│   ├── src/
│   │   ├── components/        # Reusable UI components
│   │   │   ├── ui/            # shadcn/ui components
│   │   │   ├── layout/        # Sidebar, TopBar, Layout
│   │   │   ├── leads/         # LeadTable, LeadForm, ImportModal
│   │   │   ├── dialer/        # DialerControls, CallTimer, ScriptPanel
│   │   │   ├── callbacks/     # CallbackForm, CallbackQueue
│   │   │   └── reports/       # StatCard, Leaderboard, Charts
│   │   ├── pages/             # Route-level page components
│   │   │   ├── Login.tsx
│   │   │   ├── Dashboard.tsx
│   │   │   ├── Leads.tsx
│   │   │   ├── Dialer.tsx
│   │   │   ├── Callbacks.tsx
│   │   │   ├── Reports.tsx
│   │   │   ├── Scripts.tsx
│   │   │   ├── Agents.tsx
│   │   │   ├── Settings.tsx
│   │   │   └── Integrations.tsx
│   │   ├── hooks/             # Custom React hooks
│   │   ├── stores/            # Zustand stores
│   │   ├── lib/               # API client, utils, types
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── tailwind.config.ts
│   ├── vite.config.ts
│   ├── tsconfig.json
│   └── package.json
│
├── server/                    # Express backend
│   ├── src/
│   │   ├── db/
│   │   │   ├── schema.ts      # Drizzle table definitions
│   │   │   ├── migrations/    # Auto-generated SQL migrations
│   │   │   └── seed.ts        # Demo data seeder
│   │   ├── routes/
│   │   │   ├── auth.ts
│   │   │   ├── campaigns.ts
│   │   │   ├── leads.ts
│   │   │   ├── calls.ts
│   │   │   ├── dispositions.ts
│   │   │   ├── callbacks.ts
│   │   │   ├── scripts.ts
│   │   │   ├── reports.ts
│   │   │   ├── integrations.ts
│   │   │   └── webhooks.ts
│   │   ├── services/
│   │   │   ├── telephony.ts   # Twilio abstraction (mockable)
│   │   │   ├── dialer.ts      # Preview/Progressive dialer logic
│   │   │   ├── assignment.ts  # Lead assignment / round-robin
│   │   │   └── sheets.ts      # Google Sheets import
│   │   ├── middleware/
│   │   │   ├── auth.ts        # JWT verification
│   │   │   ├── roles.ts       # Role-based access
│   │   │   └── logger.ts      # Activity logging
│   │   ├── socket/
│   │   │   └── index.ts       # Socket.IO event handlers
│   │   ├── utils/
│   │   ├── app.ts             # Express app setup
│   │   └── index.ts           # Server entry point
│   ├── drizzle.config.ts
│   ├── tsconfig.json
│   └── package.json
│
├── .env.example
├── docker-compose.yml         # PostgreSQL for local dev
├── package.json               # Root workspace scripts
└── README.md
```
