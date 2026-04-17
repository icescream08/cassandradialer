import { create } from "zustand";
import { api } from "../lib/api";
import { getSocket, disconnectSocket } from "../lib/socket";

interface User {
  id: string;
  email: string;
  fullName: string;
  role: "admin" | "supervisor" | "agent";
  status: string;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  checkAuth: () => Promise<void>;
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  loading: true,

  login: async (email, password) => {
    const res = await api.post<{ token: string; user: User }>("/auth/login", {
      email,
      password,
    });
    api.setToken(res.token);
    set({ user: res.user });
    // Connect socket after successful auth
    getSocket();
  },

  logout: () => {
    disconnectSocket();
    api.setToken(null);
    set({ user: null });
  },

  checkAuth: async () => {
    const token = api.getToken();
    if (!token) {
      set({ loading: false });
      return;
    }
    try {
      const res = await api.get<{ user: User }>("/auth/me");
      set({ user: res.user, loading: false });
      getSocket();
    } catch {
      api.setToken(null);
      set({ user: null, loading: false });
    }
  },
}));
