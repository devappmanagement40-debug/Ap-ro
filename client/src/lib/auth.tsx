import { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { LoginPayload, User } from "@shared/schema";
import { apiRequest } from "./queryClient";
import { getPreviewTestUser } from "./preview-test-state";

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (credentials: LoginPayload) => Promise<void>;
  register: (data: {
    method: "email" | "phone";
    fullName: string;
    email?: string;
    phone?: string;
    country: string;
    password: string;
    transactionPassword: string;
    invitationCode?: string;
    captchaCode: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const previewTestUser = getPreviewTestUser();
  const [user, setUser] = useState<User | null>(previewTestUser);
  const [isLoading, setIsLoading] = useState(!previewTestUser);

  const refreshUser = useCallback(async () => {
    const testUser = getPreviewTestUser();
    if (testUser) {
      setUser(testUser);
      setIsLoading(false);
      return;
    }
    try {
      const response = await fetch("/api/auth/me", { credentials: "include" });
      if (response.ok) {
        const data = await response.json();
        setUser(data.user);
      } else if (response.status === 401) {
        setUser(null);
      }
    } catch {
      // Keep the last known user during a transient network failure.
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();

    const refreshOnReturn = () => {
      if (document.visibilityState === "visible") refreshUser();
    };

    window.addEventListener("focus", refreshOnReturn);
    document.addEventListener("visibilitychange", refreshOnReturn);

    return () => {
      window.removeEventListener("focus", refreshOnReturn);
      document.removeEventListener("visibilitychange", refreshOnReturn);
    };
  }, [refreshUser]);

  useEffect(() => {
    if (!user?.id) return;

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshUser();
    }, 60_000);

    return () => window.clearInterval(interval);
  }, [user?.id, refreshUser]);

  const login = async (credentials: LoginPayload) => {
    const response = await apiRequest("POST", "/api/auth/login", credentials);
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "Erreur de connexion");
    }
    setUser(data.user);
  };

  const register = async (data: {
    method: "email" | "phone";
    fullName: string;
    email?: string;
    phone?: string;
    country: string;
    password: string;
    transactionPassword: string;
    invitationCode?: string;
    captchaCode: string;
  }) => {
    const response = await apiRequest("POST", "/api/auth/register", data);
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message || "Erreur d'inscription");
    }
    setUser(result.user);
  };

  const logout = async () => {
    await apiRequest("POST", "/api/auth/logout", {});
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
