# Cassandra Deployment Guide

Deploy Cassandra to **Fly.io free tier** in ~10 minutes. Cost: **$0/month** ongoing (within free limits).

---

## What you'll get

- A real URL like `https://cassandra-dialer.fly.dev` accessible from anywhere
- Always-on server (no sleeping or cold starts)
- 512MB RAM, shared CPU, 3GB persistent disk (plenty for a small team)
- Free HTTPS certificate
- Auto-seeded admin account on first boot

---

## Prerequisites

1. **GitHub account** — code is already pushed to https://github.com/icescream08/cassandradialer
2. **Credit card** — Fly requires one for identity verification. You will **not** be charged as long as you stay on free-tier VM specs (our `fly.toml` is configured for this).
3. **Docker is NOT required** — Fly builds the container on their servers

---

## Step 1: Install the Fly CLI

### Windows (PowerShell)
```powershell
iwr https://fly.io/install.ps1 -useb | iex
```

### macOS / Linux
```bash
curl -L https://fly.io/install.sh | sh
```

After install, close and reopen your terminal so `flyctl` is on your PATH.

Verify:
```bash
flyctl version
```

---

## Step 2: Sign up / log in to Fly

```bash
flyctl auth signup    # if you don't have an account yet
# OR
flyctl auth login     # if you do
```

This opens a browser window. Sign in with GitHub for the fastest path.

When prompted, enter a credit card for identity verification.

---

## Step 3: Launch the app

From the project root folder:

```bash
cd path/to/cassandradialer
flyctl launch --no-deploy --copy-config
```

When prompted:
- **App name:** accept the default or pick your own (e.g. `cassandra-yourname`)
- **Region:** pick the one closest to your sales team (e.g. `iad` for US East, `sin` for Singapore, `fra` for Europe)
- **Postgres/Redis:** **No** (we use SQLite)
- **Deploy now:** **No** — we need to set secrets first

This creates the app on Fly but doesn't deploy yet.

---

## Step 4: Create the persistent volume (for SQLite)

```bash
flyctl volumes create cassandra_data --region <your-region> --size 1
```

Replace `<your-region>` with whatever you chose in step 3 (e.g. `iad`). Size 1 = 1GB, plenty for tens of thousands of leads and call records.

---

## Step 5: Set production secrets

```bash
flyctl secrets set JWT_SECRET="$(openssl rand -hex 32)"
flyctl secrets set SEED_ADMIN_EMAIL="your-email@yourcompany.com"
flyctl secrets set SEED_ADMIN_PASSWORD="$(openssl rand -hex 12)"
```

**Write down** the values! You'll need the email and password to log in the first time.

**Windows PowerShell version** (if `openssl` is unavailable):
```powershell
$jwt = -join ((0x30..0x39) + (0x61..0x7A) | Get-Random -Count 64 | ForEach-Object {[char]$_})
flyctl secrets set JWT_SECRET="$jwt"
$pw = -join ((0x30..0x39) + (0x61..0x7A) | Get-Random -Count 16 | ForEach-Object {[char]$_})
echo "Your admin password will be: $pw"
flyctl secrets set SEED_ADMIN_EMAIL="your-email@yourcompany.com"
flyctl secrets set SEED_ADMIN_PASSWORD="$pw"
```

---

## Step 6: Deploy!

```bash
flyctl deploy
```

This takes ~3-5 minutes. Fly will:
1. Build the Docker image on their servers
2. Push it to their registry
3. Start the VM with your persistent volume mounted
4. Auto-seed the admin user on first boot
5. Issue an HTTPS certificate

When it finishes, you'll see:

```
https://cassandra-dialer.fly.dev
```

Open that URL and log in with the email + password you set in Step 5.

---

## Step 7: Secure your deployment

### 7a. Change the admin password (if using a weak one)
Log in → Agents page → click yourself → set a strong password.

### 7b. Create real user accounts
Agents page → "Add User" → create accounts for your team with appropriate roles.

### 7c. (Optional) Add a custom domain
```bash
flyctl certs add dialer.yourcompany.com
```
Then add a CNAME record in your DNS pointing to `your-app.fly.dev`.

---

## Ongoing maintenance

### Deploy new changes
Whenever you update the code and push to GitHub:
```bash
git pull
flyctl deploy
```

### View logs
```bash
flyctl logs
```

### SSH into the running container
```bash
flyctl ssh console
```

### Back up the database
```bash
flyctl ssh console -C "cat /data/cassandra.db" > backup-$(date +%F).db
```

### Check disk usage
```bash
flyctl ssh console -C "du -sh /data"
```

---

## Troubleshooting

### "Volume already exists" error
If you re-run step 4 by mistake, Fly says the volume exists. Fine — skip to step 5.

### Deploy fails with "out of memory"
The default `512mb` works for small teams. If you grow past ~20 concurrent agents, bump it:
```toml
# fly.toml
[[vm]]
  size = "shared-cpu-1x"
  memory = "1gb"
```
Note: 1GB VMs are no longer free — you'd pay ~$2-3/month.

### Can't log in after deploy
Check logs: `flyctl logs`. Look for `[db] Seeded admin:` — that line confirms the admin was created with your configured email/password.

### Database got corrupted
Restore from backup:
```bash
flyctl ssh console
# Inside the VM:
mv /data/cassandra.db /data/cassandra.db.bad
# exit, then from your local machine:
cat backup-2026-04-17.db | flyctl ssh console -C "cat > /data/cassandra.db"
flyctl apps restart cassandra-dialer
```

---

## What about Twilio?

The current deploy uses **mock telephony** — calls are simulated with timers. Agents can use the UI fully to practice the workflow, tag dispositions, schedule callbacks, etc. No real phone calls are made.

To enable real calls:
1. Sign up for Twilio (free $15 trial credit)
2. Buy a phone number ($1/month)
3. Go to Settings in Cassandra → paste your Account SID, Auth Token, Phone Number
4. Next step in development: wire the client's `Dialer.tsx::startCall` to Twilio's browser Voice SDK

The codebase is structured for this — the `calls` route already has a `twilio_call_sid` field ready to populate, and Settings has all the Twilio fields.

---

## Cost estimate

| Item | Cost |
|------|------|
| Fly.io VM (shared-cpu-1x, 512MB) | **Free** (within included resources) |
| Fly.io volume (1GB) | **Free** (up to 3GB total across all apps) |
| Fly.io bandwidth | **Free** (up to 160GB/month — way more than you'll use) |
| HTTPS cert | **Free** |
| **Total ongoing** | **$0/month** |

You pay only if you:
- Scale VM memory above 512MB
- Add more volumes beyond 3GB
- Run more than 3 VMs
- Use Twilio (pay-per-minute calling, roughly $0.013/min)
