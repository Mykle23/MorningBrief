import { createAuthClient } from "better-auth/react";

const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3001/api/v1";
const url = new URL(apiUrl);
const origin = url.origin; // http://localhost:3001
const path = url.pathname; // /api/v1 (or /api/v1/)

export const authClient = createAuthClient({
  baseURL: origin,
  basePath: `${path.replace(/\/$/, "")}/auth`, // /api/v1/auth
});
