import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { prisma } from "../config/database.js";
import type { AppEnv } from "../app.js";
import { AppError } from "../utils/errors.js";
import { getAllPlugins } from "../plugins/plugin-registry.js";

const source = new Hono<AppEnv>();

// GET /api/v1/sources - List user's subscribed sources
source.get("/", async (c) => {
  const user = c.get("user");
  if (!user) throw new AppError(401, "Unauthorized");

  const sources = await prisma.userSource.findMany({
    where: { userId: user.id },
    include: {
      source: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return c.json(sources);
});

// POST /api/v1/sources/validate - Validate a source URL/ID
source.post(
  "/validate",
  zValidator(
    "json",
    z.object({
      input: z.string().min(1),
      pluginName: z.string().optional(),
    })
  ),
  async (c) => {
    const { input, pluginName } = c.req.valid("json");
    
    // Iterate through plugins to find one that can validate this input
    const plugins = getAllPlugins();
    
    for (const plugin of plugins) {
      if (pluginName && plugin.name !== pluginName) continue;
      
      const validation = await plugin.validateSource(input);
      if (validation.isValid) {
        return c.json({
          isValid: true,
          pluginName: plugin.name,
          name: validation.name,
          externalId: validation.externalId,
          thumbnail: validation.thumbnail,
        });
      }
    }

    return c.json({ isValid: false, error: "No plugin supports this URL" }, 400);
  }
);

// POST /api/v1/sources/subscribe - Subscribe to a source
source.post(
  "/subscribe",
  zValidator(
    "json",
    z.object({
      pluginName: z.string(),
      externalId: z.string(),
      displayName: z.string(),
      thumbnail: z.string().optional(),
    })
  ),
  async (c) => {
    const user = c.get("user");
    if (!user) throw new AppError(401, "Unauthorized");
    
    const { pluginName, externalId, displayName, thumbnail } = c.req.valid("json");

    // 1. Find or create global source
    const source = await prisma.source.upsert({
      where: {
        pluginName_externalId: {
          pluginName,
          externalId,
        },
      },
      update: {
        // Update thumbnail if provided and changed (optional)
        thumbnail: thumbnail || undefined,
      }, 
      create: {
        pluginName,
        externalId,
        displayName,
        thumbnail,
        isActive: true, // Default to active
      },
    });

    // 2. Create UserSource subscription if not exists
    // We use upsert on UserSource to be safe, though create with checking is also fine
    // But UserSource has unique constraint on userId_sourceId
    const userSource = await prisma.userSource.upsert({
        where: {
            userId_sourceId: {
                userId: user.id,
                sourceId: source.id
            }
        },
        update: {},
        create: {
            userId: user.id,
            sourceId: source.id
        },
        include: {
            source: true
        }
    });

    return c.json(userSource, 201);
  }
);

// DELETE /api/v1/sources/:id/unsubscribe - Unsubscribe from source
source.delete("/:id/unsubscribe", async (c) => {
    const user = c.get("user");
    if (!user) throw new AppError(401, "Unauthorized");
    
    const id = c.req.param("id"); // This is userSource.id or source.id? 
    // Usually frontend sends userSource.id, but let's handle if it sends sourceId.
    // Let's assume it sends userSource.id (the subscription ID).
    // Or maybe sourceId makes more sense "unsubscribe from Source X".
    
    // Let's delete by userId + sourceId to be flexible if :id is sourceId
    // OR delete by id if :id is UserSource id.
    
    // Let's try to delete UserSource where id = :id AND userId = user.id
    try {
        await prisma.userSource.delete({
            where: {
                id: id, // Assuming :id is the UserSource ID
                userId: user.id
            }
        });
    } catch {
        // If not found by ID, maybe it was a sourceId?
        // Let's try to find by sourceId
        const userSource = await prisma.userSource.findFirst({
            where: {
                userId: user.id,
                sourceId: id
            }
        });
        
        if (userSource) {
             await prisma.userSource.delete({
                where: { id: userSource.id }
            });
        } else {
            // Already unsubscribed or didn't exist
            return c.json({ success: true }); // Idempotent
        }
    }

    return c.json({ success: true });
});

export { source };
