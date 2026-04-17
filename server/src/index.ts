import "dotenv/config";
import http from "http";
import app from "./app";
import { initSocket } from "./socket";
import { initializeDatabase } from "./db/init";

const PORT = parseInt(process.env.PORT || "3001");

async function start() {
  // Create tables + seed default admin if needed (no-op if DB is already set up)
  await initializeDatabase();

  const server = http.createServer(app);
  initSocket(server);

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Cassandra server running on http://localhost:${PORT}`);
    console.log(`  API: http://localhost:${PORT}/api`);
    console.log(`  Health: http://localhost:${PORT}/api/health`);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
