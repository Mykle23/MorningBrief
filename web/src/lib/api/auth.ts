import { apiFetch } from "./client";

export interface User {
  id: string;
  name: string;
  email: string;
  language: string;
  summaryLength: string;
  userContext: string | null;
  telegramChatId: string | null;
  createdAt: string;
}

export interface Session {
  user: User;
  session: { id: string; expiresAt: string };
}

export async function getSession(): Promise<Session | null> {
  try {
    return await apiFetch<Session>("/auth/session");
  } catch {
    return null;
  }
}

export async function signIn(email: string, password: string): Promise<Session> {
  return apiFetch<Session>("/auth/sign-in", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function signUp(
  name: string,
  email: string,
  password: string,
): Promise<Session> {
  return apiFetch<Session>("/auth/sign-up", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  });
}

export async function signOut(): Promise<void> {
  await apiFetch("/auth/sign-out", { method: "POST" });
}
