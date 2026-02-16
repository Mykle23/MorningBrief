import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { prisma } from "../config/database.js";
import type { AppEnv } from "../app.js";
import { AppError } from "../utils/errors.js";

const digest = new Hono<AppEnv>();

// GET /api/v1/digests - List digests
digest.get(
  "/",
  zValidator(
    "query",
    z.object({
      limit: z.coerce.number().min(1).default(20),
      cursor: z.string().optional(),
    })
  ),
  async (c) => {
    const user = c.get("user");
    if (!user) throw new AppError(401, "Unauthorized");

    const { limit, cursor } = c.req.valid("query");

    const digests = await prisma.digest.findMany({
      where: { userId: user.id },
      take: limit + 1, // Get one more to check for next page but we won't return it
      cursor: cursor ? { id: cursor } : undefined,
      orderBy: { createdAt: "desc" },
      include: {
        topic: true,
      },
    });

    let nextCursor: string | undefined = undefined;
    if (digests.length > limit) {
      const nextItem = digests.pop();
      nextCursor = nextItem?.id;
    }

    return c.json({
      digests: digests,
      nextCursor,
    });
  }
);

// GET /api/v1/digests/:id - Get digest details
digest.get("/:id", async (c) => {
  const user = c.get("user");
  if (!user) throw new AppError(401, "Unauthorized");

  const id = c.req.param("id");

  const d = await prisma.digest.findUnique({
    where: { id, userId: user.id }, // Security: Must belong to user
    include: {
      topic: true,
      digestItems: {
        include: {
          contentItem: {
              include: {
                  source: true
              }
          },
          summary: true,
        },
      },
    },
  });

  if (!d) throw new AppError(404, "Digest not found");

  return c.json(d);
});

export { digest };
