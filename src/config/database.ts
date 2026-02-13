import { resolve } from "node:path";
import { PrismaClient } from "../generated/prisma/client.js";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { env } from "./env.js";
import { logger } from "../utils/logger.js";

// Strip the "file:" prefix so we can resolve relative paths from project root
const raw = env.DATABASE_URL;
const relative = raw.replace(/^file:/, "");
const absolute = resolve(relative);

const adapter = new PrismaLibSql({ url: `file:${absolute}` });

export const prisma = new PrismaClient({ adapter });

export async function initDatabase(): Promise<void> {
  // WAL mode and foreign keys are set via libsql adapter automatically
  logger.info("Database connected via libsql adapter");
}
