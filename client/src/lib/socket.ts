import { io, Socket } from "socket.io-client";
import { api } from "./api";

let socket: Socket | null = null;

export function getSocket(): Socket | null {
  const token = api.getToken();
  if (!token) return null;

  if (socket && socket.connected) return socket;

  socket = io({
    auth: { token },
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionDelay: 1000,
  });

  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
