import { useEffect, useState } from "react";
import { getSocket } from "../lib/socket";

interface AgentStatusUpdate {
  userId: string;
  status: string;
}

/** Subscribes to agent:status-update events. Returns a map of userId -> status. */
export function useLiveAgentStatuses(): Record<string, string> {
  const [statuses, setStatuses] = useState<Record<string, string>>({});

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handler = (update: AgentStatusUpdate) => {
      setStatuses((prev) => ({ ...prev, [update.userId]: update.status }));
    };

    socket.on("agent:status-update", handler);
    return () => {
      socket.off("agent:status-update", handler);
    };
  }, []);

  return statuses;
}
