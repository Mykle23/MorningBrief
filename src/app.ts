import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { auth } from "./config/auth.js";
import { env } from "./config/env.js";
import { logger } from "./utils/logger.js";
import { AppError } from "./utils/errors.js";
import { health } from "./routes/health.route.js";

// ─── Hono app types ─────────────────────────────────────────────────

type AuthSession = typeof auth.$Infer.Session;

interface AppEnv {
  Variables: {
    user: AuthSession["user"] | null;
    session: AuthSession["session"] | null;
  };
}

// ─── App setup ──────────────────────────────────────────────────────

const app = new Hono<AppEnv>();

// ─── Middleware ──────────────────────────────────────────────────────

app.use("*", secureHeaders());

app.use(
  "/api/*",
  cors({
    origin: ["http://localhost:5173", env.BETTER_AUTH_URL],
    allowHeaders: ["Content-Type", "Authorization", "Cookie"],
    allowMethods: ["POST", "GET", "OPTIONS", "PATCH", "DELETE"],
    credentials: true,
  }),
);

// ─── better-auth handler ────────────────────────────────────────────

app.on(["POST", "GET"], "/api/v1/auth/*", (c) => {
  return auth.handler(c.req.raw);
});

// ─── Session middleware ─────────────────────────────────────────────

app.use("/api/*", async (c, next) => {
  const session = await auth.api.getSession({
    headers: c.req.raw.headers,
  });
  c.set("user", session?.user ?? null);
  c.set("session", session?.session ?? null);
  await next();
});

// ─── Routes ─────────────────────────────────────────────────────────

import { source } from "./routes/source.route.js";
import { topic } from "./routes/topic.route.js";
import { digest } from "./routes/digest.route.js";
import { delivery } from "./routes/delivery.route.js";

app.route("/api/v1/health", health);
app.route("/api/v1/sources", source);
app.route("/api/v1/topics", topic);
app.route("/api/v1/digests", digest);
app.route("/api/v1/delivery", delivery);

// ─── Error handling ─────────────────────────────────────────────────

app.onError((err, c) => {
  if (err instanceof AppError) {
    return c.json({ error: err.message }, { status: err.statusCode as any });
  }

  logger.error(err, "Unhandled error");
  const message =
    env.NODE_ENV === "production" ? "Internal server error" : err.message;
  return c.json({ error: message });
});

app.notFound((c) => {
  return c.json({ error: "Route not found" }, 404);
});

export { app };
export type { AppEnv };
