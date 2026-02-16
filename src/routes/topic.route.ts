import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { prisma } from "../config/database.js";
import type { AppEnv } from "../app.js";
import { AppError } from "../utils/errors.js";

const topic = new Hono<AppEnv>();

// Schema for creating/updating a topic
const topicSchema = z.object({
  name: z.string().min(1, "Name is required"),
  schedule: z.string().default("0 7 * * *"), // Default daily at 7am
  timezone: z.string().default("Europe/Madrid"),
  aiInstructions: z.string().optional(),
  isActive: z.boolean().default(true),
});

// GET /api/v1/topics - List topics
topic.get("/", async (c) => {
  const user = c.get("user");
  if (!user) throw new AppError(401, "Unauthorized");

  const topics = await prisma.topic.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      topicSources: {
        include: {
          source: true,
        },
      },
    },
  });

  return c.json(topics);
});

// POST /api/v1/topics - Create topic
topic.post(
  "/",
  zValidator("json", topicSchema),
  async (c) => {
    const user = c.get("user");
    if (!user) throw new AppError(401, "Unauthorized");

    const data = c.req.valid("json");

    // Start with triggerScheduleId = null, will implement Trigger.dev logic later or simulate it
    const newTopic = await prisma.topic.create({
      data: {
        ...data,
        userId: user.id,
        triggerScheduleId: `sched_${Date.now()}`, // Dummy ID for now
      },
      include: {
        topicSources: true,
      },
    });

    return c.json(newTopic, 201);
  }
);

// PATCH /api/v1/topics/:id - Update topic
topic.patch(
  "/:id",
  zValidator("json", topicSchema.partial()),
  async (c) => {
    const user = c.get("user");
    if (!user) throw new AppError(401, "Unauthorized");

    const id = c.req.param("id");
    const data = c.req.valid("json");

    const updated = await prisma.topic.update({
      where: { id, userId: user.id },
      data,
    });

    return c.json(updated);
  }
);

// DELETE /api/v1/topics/:id - Delete topic
topic.delete("/:id", async (c) => {
  const user = c.get("user");
  if (!user) throw new AppError(401, "Unauthorized");

  const id = c.req.param("id");

  await prisma.topic.delete({
    where: { id, userId: user.id },
  });

  return c.json({ success: true });
});

// GET /api/v1/topics/:id/sources - List sources for a topic
topic.get("/:id/sources", async (c) => {
  const user = c.get("user");
  if (!user) throw new AppError(401, "Unauthorized");

  const id = c.req.param("id");

  const t = await prisma.topic.findUnique({
    where: { id, userId: user.id },
    include: {
      topicSources: {
        include: {
          source: true,
        },
      },
    },
  });

  if (!t) throw new AppError(404, "Topic not found");

  return c.json(t.topicSources.map((ts) => ts.source));
});

// POST /api/v1/topics/:id/sources - Add source to topic
topic.post(
  "/:id/sources",
  zValidator(
    "json",
    z.object({
      sourceId: z.string(),
    })
  ),
  async (c) => {
    const user = c.get("user");
    if (!user) throw new AppError(401, "Unauthorized");

    const topicId = c.req.param("id");
    const { sourceId } = c.req.valid("json");

    // Verify source exists (global)
    const sourceExists = await prisma.source.findUnique({
      where: { id: sourceId },
    });
    if (!sourceExists) throw new AppError(404, "Source not found");

    // Verify topic belongs to user
    const topicExists = await prisma.topic.findFirst({
        where: { id: topicId, userId: user.id }
    });
    if (!topicExists) throw new AppError(404, "Topic not found");

    const ts = await prisma.topicSource.create({
      data: {
        topicId,
        sourceId,
      },
    });

    return c.json(ts, 201);
  }
);

// DELETE /api/v1/topics/:id/sources/:sourceId - Remove source from topic
topic.delete("/:id/sources/:sourceId", async (c) => {
  const user = c.get("user");
  if (!user) throw new AppError(401, "Unauthorized");

  const topicId = c.req.param("id");
  const sourceId = c.req.param("sourceId");
  
  // Verify topic ownership
  const topicExists = await prisma.topic.findFirst({
      where: { id: topicId, userId: user.id }
  });
  if (!topicExists) throw new AppError(404, "Topic not found");

  await prisma.topicSource.delete({
    where: {
      topicId_sourceId: {
        topicId,
        sourceId,
      },
    },
  });

  return c.json({ success: true });
});


export { topic };
