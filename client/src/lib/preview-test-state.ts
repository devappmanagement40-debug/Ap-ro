import type { User } from "@shared/schema";

export type PreviewTestRole = "member" | "admin";

declare global {
  interface Window {
    __AXIOM_PREVIEW_TEST_ROLE__?: PreviewTestRole;
    __AXIOM_PREVIEW_TEST_USER__?: User;
  }
}

export function getPreviewTestRole(): PreviewTestRole | null {
  if (!import.meta.env.DEV || typeof window === "undefined") return null;
  return window.__AXIOM_PREVIEW_TEST_ROLE__ ?? null;
}

export function getPreviewTestUser(): User | null {
  if (!import.meta.env.DEV || typeof window === "undefined") return null;
  return window.__AXIOM_PREVIEW_TEST_USER__ ?? null;
}

export function setPreviewTestSession(role: PreviewTestRole, user: User): void {
  if (!import.meta.env.DEV || typeof window === "undefined") return;
  window.__AXIOM_PREVIEW_TEST_ROLE__ = role;
  window.__AXIOM_PREVIEW_TEST_USER__ = user;
}
