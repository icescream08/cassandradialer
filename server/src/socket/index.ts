import { Server as HttpServer } from "http";
import { Server, Socket } from "socket.io";
import jwt from "jsonwebtoken";
import { AuthPayload } from "../middleware/auth";

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";

let io: Server;

export function initSocket(httpServer: HttpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || "http://localhost:5173",
      methods: ["GET", "POST"],
    },
  });

  // Authenticate socket connections
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) return next(new Error("Authentication required"));
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as AuthPayload;
      (socket as any).user = decoded;
      next();
    } catch {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket: Socket) => {
    const user = (socket as any).user as AuthPayload;
    console.log(`Socket connected: ${user.email} (${user.role})`);

    // Join a room based on user ID for targeted messages
    socket.join(`user:${user.userId}`);
    socket.join(`role:${user.role}`);

    // Agent status change
    socket.on("agent:status", (status: string) => {
      io.emit("agent:status-update", { userId: user.userId, status });
    });

    socket.on("disconnect", () => {
      console.log(`Socket disconnected: ${user.email}`);
      io.emit("agent:status-update", { userId: user.userId, status: "offline" });
    });
  });

  return io;
}

export function getIO() {
  return io;
}
