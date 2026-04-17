import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import authRoutes from "./routes/auth";
import campaignRoutes from "./routes/campaigns";
import leadRoutes from "./routes/leads";
import agentRoutes from "./routes/agents";
import callRoutes from "./routes/calls";
import dispositionRoutes from "./routes/dispositions";
import scriptRoutes from "./routes/scripts";
import callbackRoutes from "./routes/callbacks";
import reportRoutes from "./routes/reports";
import userRoutes from "./routes/users";
import settingsRoutes from "./routes/settings";
import integrationRoutes from "./routes/integrations";
import webhookRoutes from "./routes/webhooks";

const app = express();

// In production the client is served from the same origin, so CORS is a no-op.
// In dev the Vite proxy handles this — but CORS is still useful if you ever
// point the client elsewhere.
app.use(
  cors({
    origin: process.env.CLIENT_URL || true,
    credentials: true,
  })
);
app.use(express.json({ limit: "10mb" }));

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/campaigns", campaignRoutes);
app.use("/api/leads", leadRoutes);
app.use("/api/agents", agentRoutes);
app.use("/api/calls", callRoutes);
app.use("/api/dispositions", dispositionRoutes);
app.use("/api/scripts", scriptRoutes);
app.use("/api/callbacks", callbackRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/users", userRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/integrations", integrationRoutes);
app.use("/api/webhooks", webhookRoutes);

// ── Serve built client in production ─────────────────────────────────
// The client's `vite build` output is copied into ../client-dist at build time
// (see Dockerfile). If the dist folder exists, serve it and fall through to
// index.html for SPA routing.
const clientDistPath = path.resolve(__dirname, "../../client-dist");
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));

  // SPA fallback — any non-API route returns index.html so React Router works
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(clientDistPath, "index.html"));
  });
  console.log(`[server] serving built client from ${clientDistPath}`);
}

export default app;
