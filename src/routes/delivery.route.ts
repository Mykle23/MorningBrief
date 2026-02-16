import { Hono } from "hono";
import { prisma } from "../config/database.js";
import type { AppEnv } from "../app.js";
import { AppError } from "../utils/errors.js";

const delivery = new Hono<AppEnv>();

// GET /api/v1/delivery/status
delivery.get("/status", async (c) => {
  const user = c.get("user");
  if (!user) throw new AppError(401, "Unauthorized");

  // In a real app we'd fetch this from DB or external service
  // For now, checks if telegramChatId is set in User model
  
  const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { telegramChatId: true }
  });

  return c.json({
    telegram: {
      linked: !!dbUser?.telegramChatId,
      chatId: dbUser?.telegramChatId || null,
    },
  });
});

// GET /api/v1/delivery/telegram/link
delivery.get("/telegram/link", async (c) => {
  const user = c.get("user");
  if (!user) throw new AppError(401, "Unauthorized");

  // Generate a deep link to the bot with a start parameter containing the user ID
  // This allows the bot to know which user is connecting
  // Example: https://t.me/MyBot?start=user_12345
  
  // We should have the bot username in env
  const botUsername = process.env.TELEGRAM_BOT_USERNAME || "MorningBriefBot";
  const url = `https://t.me/${botUsername}?start=${user.id}`;

  return c.json({ url });
});

// DELETE /api/v1/delivery/telegram/unlink
delivery.delete("/telegram/unlink", async (c) => {
  const user = c.get("user");
  if (!user) throw new AppError(401, "Unauthorized");

  await prisma.user.update({
    where: { id: user.id },
    data: { telegramChatId: null },
  });

  return c.json({ success: true });
});

export { delivery };
