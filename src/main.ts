import { env } from "./config/env.js";
import { logger } from "./utils/logger.js";
import { initDatabase, prisma } from "./config/database.js";
import { app } from "./app.js";
import { serve } from "@hono/node-server";

async function main(): Promise<void> {
  // Initialize database (WAL mode, foreign keys)
  await initDatabase();

  // Start HTTP server
  const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
    logger.info(`MorningBrief server running on http://localhost:${info.port}`);
    logger.info(`Health check: http://localhost:${info.port}/api/v1/health`);
  });

  // ─── Graceful shutdown ──────────────────────────────────────────

  const shutdown = async (signal: string): Promise<void> => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    server.close();
    await prisma.$disconnect();
    logger.info("Shutdown complete");
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((err: unknown) => {
  logger.fatal(err, "Failed to start MorningBrief");
  process.exit(1);
});
