import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  // Server
  PORT: z.string().default("3001").transform(Number),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  LOG_LEVEL: z
    .enum(["debug", "info", "warn", "error"])
    .default("info"),

  // Database
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  // AI Gateway (MultiRouter AI)
  MULTIROUTER_URL: z.string().default("http://localhost:3000"),
  MULTIROUTER_API_KEY: z.string().default(""),

  // Telegram
  TELEGRAM_BOT_TOKEN: z.string().default(""),

  // Auth (better-auth)
  BETTER_AUTH_SECRET: z
    .string()
    .min(16, "BETTER_AUTH_SECRET must be at least 16 characters"),
  BETTER_AUTH_URL: z.string().default("http://localhost:3001"),

  // Trigger.dev
  TRIGGER_SECRET_KEY: z.string().default(""),
});

export type Env = z.infer<typeof envSchema>;
export const env = envSchema.parse(process.env);
