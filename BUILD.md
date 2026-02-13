# MorningBrief — Phase 1 Build Guide

> Self-contained implementation reference for building the MorningBrief MVP.
> This document contains EVERYTHING needed to build Phase 1 from scratch in a new chat session.
>
> **Project path:** `C:\Development\Mykle23\MorningBrief`
> **Related project:** `C:\Development\Mykle23\MultiRouter-AI` (follow its conventions)

---

## What Is MorningBrief

A self-hosted content aggregation app that:
1. Fetches content from YouTube channels (Phase 1), RSS feeds, newsletters (later)
2. Generates AI-powered summaries via MultiRouter AI (openai SDK with custom baseURL)
3. Delivers formatted digests to Telegram on a per-topic cron schedule
4. Multi-user from day one with isolated data per user

---

## Tech Stack (Final Decisions)

| Category | Technology | Version/Notes |
|:---|:---|:---|
| Runtime | Node.js 20+ | ESNext target, `"type": "module"` in package.json |
| Language | TypeScript 5.x | Strict mode, same tsconfig as MultiRouter-AI |
| Framework | **Hono** + `@hono/node-server` | NOT Express. Lightweight, TypeScript-native |
| ORM | **Prisma** | NOT Drizzle. Auto-generated types, familiar |
| Database | SQLite (WAL mode) | `file:./data/morningbrief.db` |
| Auth | **better-auth** + Prisma adapter | Session-based, NOT JWT. Drop-in |
| Job Scheduling | **Trigger.dev** v3 | Replaces node-cron. User has account ready |
| AI Client | **openai** SDK | `baseURL` pointed at MultiRouter AI instance |
| Telegram | **grammy** | Bot framework |
| Validation | **Zod** + `@hono/zod-validator` | Input + env validation |
| Logging | **Pino** + pino-pretty (dev) | Structured JSON logging |
| RSS | **rss-parser** | YouTube RSS feeds |
| Transcripts | **youtube-transcript** | Extract subtitles |
| Rate Limiting | **p-limit** | Max 5 concurrent fetches |

### Dev tooling (match MultiRouter-AI)
- `tsx` for dev (hot reload with `tsx watch`)
- ESLint flat config + typescript-eslint
- pino-pretty for dev logging
- No build step needed (tsx runs TypeScript directly)

---

## Architecture: Two-Job System

```
JOB 1: content-fetcher (Trigger.dev, every 4h, GLOBAL)
  → Fetches ALL active sources (YouTube RSS feeds)
  → Deduplicates via UNIQUE(sourceId, externalId)
  → Stores in content_items table
  → NO AI, NO summarization, NO user context
  → Rate limited: p-limit(5) concurrent

JOB 2: digest-builder (Trigger.dev, per-topic cron schedule)
  → Triggered by per-topic Trigger.dev schedule
  → Queries new content_items since topic.lastDigestAt
  → Summarizes each item (openai SDK → MultiRouter AI)
  → Checks summary cache first (summaries table)
  → Formats Telegram HTML message
  → Delivers via grammy bot
  → Updates topic.lastDigestAt
```

**Why separated:** Content is fetched globally (1x per source regardless of users).
YouTube RSS only shows 15 latest videos — frequent fetch prevents data loss.
If AI is down, content is still saved. Summarization retried independently.

---

## Critical Design Decisions

1. **Sources are GLOBAL** — The Fireship YouTube channel exists once in the DB. Users SUBSCRIBE to sources and assign them to topics. Content is fetched once, stored once.
2. **Summaries are CACHED** — Keyed by `(contentItemId, language, length, instructionsHash)`. Same params = same summary reused across users.
3. **User preferences are COLUMNS** — `language`, `summaryLength`, `userContext` are real columns on users table, NOT a JSON blob.
4. **Telegram linking via signed deep links** — `t.me/Bot?start=SIGNED_JWT`. No in-memory codes. JWT signed with BETTER_AUTH_SECRET, 10-min TTL.
5. **API versioned at `/api/v1/`** — All routes under this prefix.
6. **better-auth uses sessions, NOT JWT** — Session cookie-based auth. No manual token management.
7. **No `isConfigured()` on plugin interface** — Removed. Configuration validated per-source in `validateSource()`.

---

## Data Model (Prisma Schema)

### better-auth Required Tables

better-auth needs these tables (generate via `npx @better-auth/cli@latest generate`):
- `User` — id, name, email, emailVerified, image, createdAt, updatedAt
- `Session` — id, userId, expiresAt, token, ipAddress, userAgent, createdAt, updatedAt
- `Account` — id, userId, accountId, providerId, accessToken, refreshToken, expiresAt, password, createdAt, updatedAt
- `Verification` — id, identifier, value, expiresAt, createdAt, updatedAt

### Custom fields added to User

```
language        String   @default("en")
summaryLength   String   @default("medium")    // "short" | "medium" | "detailed"
userContext     String?                         // "I'm a software engineer focused on TypeScript"
telegramChatId  String?  @unique
```

### Application Tables

```
Topic
├── id                String   @id @default(uuid())
├── userId            String   (FK → User)
├── name              String   ("Programming", "Investments")
├── schedule          String   (cron: "0 7 * * *")
├── timezone          String   ("Europe/Madrid")
├── aiInstructions    String?  ("Focus on practical code examples")
├── isActive          Boolean  @default(true)
├── lastDigestAt      DateTime?
├── triggerScheduleId String?  (Trigger.dev schedule ID)
├── createdAt         DateTime @default(now())
└── updatedAt         DateTime @updatedAt

Source (GLOBAL — no userId!)
├── id                   String   @id @default(uuid())
├── pluginName           String   ("youtube", "rss")
├── externalId           String   (channel ID, feed URL)
├── displayName          String   ("Fireship", "bytes.dev")
├── config               String?  (JSON, plugin-specific)
├── isActive             Boolean  @default(true)
├── lastFetchedAt        DateTime?
├── consecutiveFailures  Int      @default(0)
├── createdAt            DateTime @default(now())
└── updatedAt            DateTime @updatedAt
└── @@unique([pluginName, externalId])

UserSource (user subscribes to source)
├── id        String   @id @default(uuid())
├── userId    String   (FK → User)
├── sourceId  String   (FK → Source)
├── createdAt DateTime @default(now())
└── @@unique([userId, sourceId])

TopicSource (assign source to topic)
├── topicId  String (FK → Topic)
├── sourceId String (FK → Source)
└── @@id([topicId, sourceId])

ContentItem (GLOBAL — belongs to source, not user)
├── id          String   @id @default(uuid())
├── sourceId    String   (FK → Source)
├── externalId  String   (YouTube video ID)
├── title       String
├── url         String
├── author      String
├── publishedAt DateTime
├── content     String   (raw transcript, cleaned after 30 days)
├── contentType String   ("video", "article", "newsletter", "post")
├── thumbnail   String?
├── duration    Int?     (seconds)
├── metadata    String?  (JSON)
├── fetchedAt   DateTime @default(now())
└── @@unique([sourceId, externalId])

Summary (CACHED — reusable across users with same params)
├── id               String   @id @default(uuid())
├── contentItemId    String   (FK → ContentItem)
├── language         String   ("en", "es")
├── length           String   ("short", "medium", "detailed")
├── instructionsHash String?  (SHA-256 of userContext+topicInstructions, null = default)
├── summary          String
├── timeSavedSeconds Int
├── createdAt        DateTime @default(now())
└── @@unique([contentItemId, language, length, instructionsHash])

Digest
├── id            String    @id @default(uuid())
├── userId        String    (FK → User)
├── topicId       String    (FK → Topic)
├── itemCount     Int
├── totalTimeSaved Int
├── deliveredVia  String?   ("telegram", "email")
├── deliveredAt   DateTime?
├── periodStart   DateTime
├── periodEnd     DateTime
├── status        String    ("pending", "summarizing", "delivered", "failed")
├── errorMessage  String?
├── createdAt     DateTime  @default(now())
└── updatedAt     DateTime  @updatedAt

DigestItem
├── digestId      String (FK → Digest)
├── contentItemId String (FK → ContentItem)
├── summaryId     String? (FK → Summary)
└── @@id([digestId, contentItemId])
```

### Key Indexes to Add

```
ContentItem: @@index([sourceId, publishedAt])
Digest: @@index([userId, topicId, status])
Digest: @@index([userId, createdAt])
Topic: @@index([userId, isActive])
```

---

## Plugin Interface

```typescript
interface SourcePlugin {
  readonly name: string;              // "youtube", "rss", "gmail"
  readonly displayName: string;       // "YouTube", "RSS Feed"
  validateSource(input: string): Promise<SourceValidation>;
  fetchContent(source: Source, since: Date): Promise<ContentItem[]>;
}

interface ContentItem {
  sourceId: string;
  externalId: string;
  title: string;
  url: string;
  author: string;
  publishedAt: Date;
  content: string;                    // transcript for AI summarization
  contentType: "video" | "article" | "newsletter" | "post";
  thumbnail?: string;
  duration?: number;                  // seconds
  metadata?: Record<string, unknown>;
}

interface SourceValidation {
  isValid: boolean;
  name?: string;
  error?: string;
}
```

---

## Integration Patterns

### 1. better-auth + Hono

```typescript
// src/config/auth.ts
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "./database";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "sqlite" }),
  emailAndPassword: { enabled: true },
});

// src/app.ts
import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import { auth } from "./config/auth";

const app = new Hono();

// CORS before auth routes
app.use("/api/*", cors({
  origin: "http://localhost:3001",
  allowHeaders: ["Content-Type", "Authorization"],
  allowMethods: ["POST", "GET", "OPTIONS", "PATCH", "DELETE"],
  credentials: true,
}));

// Mount better-auth handler
app.on(["POST", "GET"], "/api/v1/auth/*", (c) => {
  return auth.handler(c.req.raw);
});

// Session middleware — attaches user/session to context
app.use("*", async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  c.set("user", session?.user || null);
  c.set("session", session?.session || null);
  await next();
});
```

### 2. Trigger.dev v3

```typescript
// trigger/content-fetcher.ts (declarative schedule)
import { schedules } from "@trigger.dev/sdk/v3";

export const contentFetcherTask = schedules.task({
  id: "content-fetcher",
  cron: "0 */4 * * *", // Every 4 hours
  run: async (payload) => {
    // payload.timestamp, payload.lastTimestamp available
    // Fetch all active sources...
  },
});

// trigger/digest-builder.ts (imperative/dynamic schedule)
import { task } from "@trigger.dev/sdk/v3";

export const digestBuilderTask = task({
  id: "digest-builder",
  run: async (payload: { topicId: string }) => {
    // Build digest for specific topic...
  },
});

// Schedule management in route handlers:
import { schedules } from "@trigger.dev/sdk/v3";

// Create schedule when topic created
const schedule = await schedules.create({
  task: "digest-builder",
  cron: topic.schedule,
  timezone: topic.timezone,
  deduplicationKey: `topic-${topic.id}`,
});
// Store schedule.id in topic.triggerScheduleId

// Update schedule
await schedules.update(topic.triggerScheduleId, { cron: newCron });

// Delete schedule
await schedules.del(topic.triggerScheduleId);

// Manual trigger
import { tasks } from "@trigger.dev/sdk/v3";
await tasks.trigger("digest-builder", { topicId: topic.id });
```

### 3. openai SDK → MultiRouter AI

```typescript
// src/config/ai.ts
import OpenAI from "openai";
import { env } from "./env";

export const ai = new OpenAI({
  baseURL: env.MULTIROUTER_URL,
  apiKey: env.MULTIROUTER_API_KEY || "not-needed",
});

// Usage in summarizer:
const response = await ai.chat.completions.create({
  model: "auto", // MultiRouter AI routes this
  messages: [
    { role: "system", content: systemPrompt },
    { role: "user", content: userPrompt },
  ],
  temperature: 0.3,
  max_tokens: 1000,
});
const summary = response.choices[0]?.message?.content ?? "";
```

### 4. YouTube Plugin

```typescript
// RSS fetching via rss-parser
import Parser from "rss-parser";
const parser = new Parser();
const feed = await parser.parseURL(
  `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`
);
// feed.items → array of { id, title, link, pubDate, author, ... }

// Transcript via youtube-transcript
import { YoutubeTranscript } from "youtube-transcript";
const transcript = await YoutubeTranscript.fetchTranscript(videoId);
// transcript → array of { text, duration, offset }
const fullText = transcript.map(t => t.text).join(" ");
```

### 5. Telegram Delivery (grammy)

```typescript
import { Bot } from "grammy";

const bot = new Bot(env.TELEGRAM_BOT_TOKEN);

// Deep link handler
bot.command("start", async (ctx) => {
  const token = ctx.match; // text after /start
  if (token) {
    // Verify signed JWT, extract userId, save ctx.chat.id
  } else {
    await ctx.reply("Welcome to MorningBrief!");
  }
});

// Send digest
await bot.api.sendMessage(chatId, htmlContent, { parse_mode: "HTML" });
```

---

## AI Summarization: 3-Level Prompt Strategy

```
SYSTEM PROMPT:
  "{user.userContext}"                     ← Account level (nullable)
  "You are a content briefing assistant.
   Summarize content concisely for someone who wants to decide
   whether to consume the original. Preserve key facts, names,
   and actionable info. Always respond in {user.language}."
  "{topic.aiInstructions}"                ← Topic level (nullable)

USER PROMPT:
  "Summarize this {contentType} in {summaryLength} length.
   Include the most important points and actionable takeaways.
   For videos, reference timestamps where key topics are discussed.

   Title: {title}
   Author: {author}
   Published: {publishedAt}
   Duration: {duration}

   Content:
   {content OR chunked_content}"
```

### Summary Caching Logic

```typescript
// instructionsHash = SHA-256(userContext + topicAiInstructions) or null if both empty
const cached = await prisma.summary.findUnique({
  where: {
    contentItemId_language_length_instructionsHash: {
      contentItemId: item.id,
      language: user.language,
      length: user.summaryLength,
      instructionsHash: hash ?? null, // null = shared default
    },
  },
});
if (cached) return cached; // Cache hit — no AI call
// Else: generate, cache, return
```

### Content Chunking (for long transcripts)

- If content < 2000 tokens → summarize directly
- If content > 2000 tokens → split on sentence boundaries into ~1500 token chunks
- Summarize each chunk → then summarize the summaries (hierarchical)
- Token estimation: ~4 chars per token (rough)

---

## Telegram Message Format

```html
☀️ <b>Morning Brief — Programming</b>
📅 February 12, 2026

━━━━━━━━━━━━━━━━━━

📺 <b>Fireship</b> — "React 21 just dropped"
React 21 introduces server components by default, removes
useEffect in favor of a new reactive primitive, and cuts
bundle size by 40%. Worth watching if you use React daily.
🔗 <a href="https://youtu.be/xxxxx">Watch video</a>

━━━━━━━━━━━━━━━━━━

3 items · ⏱ ~47 min saved · Delivered at 07:00 CET
```

- **HTML parse mode** (more predictable than Markdown in Telegram)
- Split at item boundaries if message > 4096 chars → "Part 1/N" headers
- 1 second delay between multi-part messages

---

## Project Structure (Final)

```
morningbrief/
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json
├── eslint.config.js
├── trigger.config.ts               # Trigger.dev configuration
├── prisma/
│   └── schema.prisma               # Full database schema
├── src/
│   ├── config/
│   │   ├── env.ts                   # Zod-validated env vars
│   │   ├── database.ts              # Prisma client + WAL mode
│   │   ├── auth.ts                  # better-auth setup
│   │   └── ai.ts                    # openai SDK client
│   ├── core/
│   │   ├── summarizer.ts            # summarizeItem() + cache logic
│   │   ├── digest-builder.ts        # Format digest from summaries
│   │   ├── chunker.ts               # Split long content
│   │   └── prompt-builder.ts        # 3-level prompt assembly
│   ├── plugins/
│   │   ├── plugin.interface.ts      # SourcePlugin + ContentItem types
│   │   ├── plugin-registry.ts       # Register and lookup plugins
│   │   └── youtube/
│   │       ├── youtube.plugin.ts    # SourcePlugin implementation
│   │       ├── youtube.rss.ts       # rss-parser wrapper
│   │       └── youtube.transcript.ts # youtube-transcript wrapper
│   ├── delivery/
│   │   ├── delivery.interface.ts    # DeliveryPlugin interface
│   │   ├── formatters/
│   │   │   ├── telegram.formatter.ts # Build Telegram HTML
│   │   │   └── message-splitter.ts  # Split >4096 char messages
│   │   └── telegram/
│   │       ├── telegram.bot.ts      # grammy bot + /start handler
│   │       └── telegram.delivery.ts # DeliveryPlugin implementation
│   ├── routes/
│   │   ├── topic.route.ts           # Topics CRUD + Trigger.dev schedule
│   │   ├── source.route.ts          # Sources: validate, subscribe, unsubscribe
│   │   ├── digest.route.ts          # Digests: list, detail, retry, trigger
│   │   ├── delivery.route.ts        # Telegram deep link generation
│   │   └── health.route.ts          # GET /api/v1/health
│   ├── utils/
│   │   ├── errors.ts                # AppError class
│   │   └── logger.ts                # Pino logger
│   ├── app.ts                       # Hono app: middleware + routes + auth
│   └── main.ts                      # Server entry + bot startup
├── trigger/
│   ├── content-fetcher.ts           # Trigger.dev: fetch all sources every 4h
│   ├── digest-builder.ts            # Trigger.dev: build+deliver digest per topic
│   └── content-cleaner.ts           # Trigger.dev: weekly cleanup old transcripts
└── seed.ts                          # Seed script for development
```

---

## Environment Variables

```env
# Server
PORT=3001
NODE_ENV=development
LOG_LEVEL=info

# Database
DATABASE_URL=file:./data/morningbrief.db

# AI Gateway (MultiRouter AI instance)
MULTIROUTER_URL=http://localhost:3000
MULTIROUTER_API_KEY=

# Telegram Bot
TELEGRAM_BOT_TOKEN=                  # From @BotFather (optional, skip if not ready)

# Auth (better-auth)
BETTER_AUTH_SECRET=change-me-to-a-random-32-char-string
BETTER_AUTH_URL=http://localhost:3001

# Trigger.dev
TRIGGER_SECRET_KEY=                  # From Trigger.dev dashboard
```

---

## API Endpoints (Phase 1)

### Auth (better-auth auto-mounted)
```
POST   /api/v1/auth/sign-up
POST   /api/v1/auth/sign-in
POST   /api/v1/auth/sign-out
GET    /api/v1/auth/session
```

### Topics
```
GET    /api/v1/topics                    → List user's topics
POST   /api/v1/topics                    → Create topic + Trigger.dev schedule
PATCH  /api/v1/topics/:id                → Update (name, schedule, aiInstructions)
DELETE /api/v1/topics/:id                → Delete + remove Trigger.dev schedule
```

### Sources
```
GET    /api/v1/sources                   → List user's subscribed sources
POST   /api/v1/sources/validate          → Validate channel ID
POST   /api/v1/sources/subscribe         → Subscribe (find-or-create global source)
DELETE /api/v1/sources/:id/unsubscribe   → Unsubscribe
```

### Topic Sources
```
GET    /api/v1/topics/:topicId/sources          → Sources in topic
POST   /api/v1/topics/:topicId/sources          → Assign source to topic
DELETE /api/v1/topics/:topicId/sources/:sourceId → Remove source from topic
```

### Digests
```
GET    /api/v1/digests                   → List (paginated)
GET    /api/v1/digests/:id               → Detail with summaries
POST   /api/v1/digests/:id/retry         → Retry failed
POST   /api/v1/digests/trigger/:topicId  → Manual trigger
```

### Delivery
```
GET    /api/v1/delivery/telegram/link    → Deep link URL
DELETE /api/v1/delivery/telegram/unlink  → Unlink Telegram
GET    /api/v1/delivery/status           → Config status
```

### System
```
GET    /api/v1/health
```

---

## Sprint-by-Sprint Execution

### Sprint 0 — Project Scaffold
**Goal:** Bootable Hono app with Prisma, better-auth, Trigger.dev, Pino, Zod env.

Files to create:
- `package.json` — deps listed above, `"type": "module"`, scripts: dev, build, start, db:push, db:seed
- `tsconfig.json` — match MultiRouter-AI (ESNext, strict, bundler resolution, noEmit)
- `eslint.config.js` — match MultiRouter-AI (flat config, typescript-eslint)
- `.env.example` — all vars documented
- `.gitignore` — node_modules, data/, .env, dist/
- `src/config/env.ts` — Zod schema validating all env vars
- `src/utils/logger.ts` — Pino with pino-pretty in dev
- `src/utils/errors.ts` — Single `AppError` class (statusCode + message)
- `src/config/database.ts` — PrismaClient singleton + WAL mode
- `src/config/auth.ts` — better-auth with Prisma adapter
- `src/routes/health.route.ts` — GET /api/v1/health
- `src/app.ts` — Hono app with cors, secureHeaders, auth handler, session middleware, error handler, health route
- `src/main.ts` — serve() + graceful shutdown
- `trigger.config.ts` — Trigger.dev project config

**Test:** `pnpm dev` → health returns ok, sign-up/sign-in work, Trigger.dev connected.

---

### Sprint 1 — Database Schema + Seed
**Goal:** All tables via Prisma. Seed script.

Files to create/modify:
- `prisma/schema.prisma` — All tables from data model above (User extended, Topic, Source, UserSource, TopicSource, ContentItem, Summary, Digest, DigestItem) + better-auth tables (Session, Account, Verification)
- `seed.ts` — 1 user, 2 topics, 3 YouTube sources, subscriptions, topic assignments

**Test:** `npx prisma db push` → tables created. `pnpm db:seed` → data populated.

---

### Sprint 2 — YouTube Plugin
**Goal:** Fetch videos via RSS, extract transcripts.

Files to create:
- `src/plugins/plugin.interface.ts` — SourcePlugin, ContentItem, SourceValidation interfaces
- `src/plugins/plugin-registry.ts` — Register plugins by name, lookup by pluginName
- `src/plugins/youtube/youtube.rss.ts` — rss-parser wrapper, returns parsed videos
- `src/plugins/youtube/youtube.transcript.ts` — youtube-transcript with fallback chain
- `src/plugins/youtube/youtube.plugin.ts` — YouTubePlugin class implementing SourcePlugin

**Test:** `plugin.validateSource("UCsBjURrPoezykLs9EqgamOA")` → `{ isValid: true, name: "Fireship" }`.

---

### Sprint 3 — Content Fetcher Job
**Goal:** Trigger.dev task fetches all sources every 4h.

Files to create:
- `trigger/content-fetcher.ts` — schedules.task, queries active sources, fetches via plugin, upserts content_items

**Test:** Trigger manually in dashboard → content_items appear in DB.

---

### Sprint 4 — AI Summarizer
**Goal:** Summarize content via openai SDK → MultiRouter AI. Cache results.

Files to create:
- `src/config/ai.ts` — openai client with custom baseURL
- `src/core/prompt-builder.ts` — Build system+user prompts from 3 levels
- `src/core/chunker.ts` — Split long text, estimate tokens
- `src/core/summarizer.ts` — summarizeItem() with cache lookup, AI call, cache write

**Test:** Summarize a real transcript → cached summary in DB. Second call → cache hit.

---

### Sprint 5 — Digest Builder + Telegram
**Goal:** Format messages, deliver via Telegram, deep link flow.

Files to create:
- `src/delivery/delivery.interface.ts` — DeliveryPlugin interface
- `src/delivery/formatters/telegram.formatter.ts` — Build HTML string
- `src/delivery/formatters/message-splitter.ts` — Split at item boundaries
- `src/delivery/telegram/telegram.bot.ts` — grammy Bot, /start deep link handler
- `src/delivery/telegram/telegram.delivery.ts` — sendDigest()
- `src/core/digest-builder.ts` — Orchestrate: items + summaries → formatted digest

**Note:** Telegram bot token is NOT ready yet. Build the code but make bot startup conditional (skip if no token).

**Test:** With token → link account via deep link, send test message.

---

### Sprint 6 — Digest Job (FULL PIPELINE)
**Goal:** End-to-end: fetch → summarize → format → deliver.

Files to create:
- `trigger/digest-builder.ts` — Full task: query new items, summarize (cached), build digest record, format, deliver, update lastDigestAt

Files to modify:
- `src/routes/topic.route.ts` — On create/update/delete → manage Trigger.dev schedules

**Test:** Seed → content-fetcher → digest-builder → Telegram message received.

---

### Sprint 7 — CRUD API
**Goal:** Full REST API for all resources.

Files to create/modify:
- `src/routes/topic.route.ts` — Full CRUD + Trigger.dev schedule management
- `src/routes/source.route.ts` — validate, subscribe (find-or-create), unsubscribe
- `src/routes/digest.route.ts` — list (paginated), detail, retry, manual trigger
- `src/routes/delivery.route.ts` — telegram/link (deep link URL), telegram/unlink, status
- Mount all routes in `src/app.ts`
- Add Zod validation schemas for all request bodies

**Test:** Full curl journey: sign up → create topic → subscribe source → assign to topic → trigger digest → list digests.

---

### Sprint 8 — Docker + Cleanup + Docs
**Goal:** Production-ready.

Files to create:
- `Dockerfile` — Multi-stage build, prisma generate in build
- `docker-compose.yml` — Single service
- `trigger/content-cleaner.ts` — Weekly: truncate old transcripts (>30 days → 500 chars), deactivate dead sources (5+ failures)

Files to modify:
- `src/main.ts` — Graceful shutdown (stop bot, disconnect Prisma)
- `README.md` — Update with final setup instructions

**Test:** `docker compose up` → fresh start → full user journey works.

---

## Conventions (From MultiRouter-AI)

### TypeScript Config
```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ESNext"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "noEmit": true,
    "forceConsistentCasingInFileNames": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "isolatedModules": true
  },
  "include": ["src/**/*.ts", "trigger/**/*.ts"],
  "exclude": ["node_modules"]
}
```

### ESLint (Flat Config)
```javascript
import globals from "globals";
import pluginJs from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { files: ["**/*.{js,mjs,cjs,ts}"] },
  { languageOptions: { globals: globals.node } },
  pluginJs.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
    },
  },
  { ignores: ["node_modules", "dist"] }
);
```

### Package.json Scripts
```json
{
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/main.ts",
    "start": "tsx src/main.ts",
    "build": "tsc --noEmit",
    "lint": "eslint .",
    "lint:fix": "eslint . --fix",
    "db:push": "prisma db push",
    "db:seed": "tsx seed.ts",
    "db:studio": "prisma studio"
  }
}
```

### Logger Pattern
```typescript
import pino from "pino";
import { env } from "../config/env";

const transport = env.NODE_ENV !== "production"
  ? { target: "pino-pretty", options: { colorize: true } }
  : undefined;

export const logger = pino({
  level: env.LOG_LEVEL,
  ...(transport && { transport }),
});
```

### Error Pattern
```typescript
export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}
```

### Route Pattern (Hono)
```typescript
import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";

const topics = new Hono()
  .get("/", async (c) => {
    const user = c.get("user");
    if (!user) return c.json({ error: "Unauthorized" }, 401);
    // ... query
    return c.json({ topics });
  })
  .post("/", zValidator("json", createTopicSchema), async (c) => {
    const user = c.get("user");
    if (!user) return c.json({ error: "Unauthorized" }, 401);
    const body = c.req.valid("json");
    // ... create
    return c.json({ topic }, 201);
  });

export { topics };
```

---

## Edge Cases to Handle

### YouTube Plugin
- No subtitles → summarize from title+description only
- Long video (>2h) → truncate transcript to ~8000 tokens
- Channel deleted → increment consecutiveFailures, deactivate after 5
- Future-dated videos (premieres) → filter out
- Duplicate videos → UNIQUE constraint handles it

### AI Summarization
- AI down → content already saved, digest retried next cycle
- Very long content (>20K tokens) → hierarchical chunking
- Empty digest (no new content) → skip silently
- 50+ items → take top 20, note "and X more"

### Telegram
- Message > 4096 chars → split at item boundaries
- User blocks bot → detect 403, mark failed
- No bot token configured → skip bot startup, log warning

---

## SQLite-Specific Notes

- Enable WAL mode on startup: `PRAGMA journal_mode = WAL;`
- Enable foreign keys: `PRAGMA foreign_keys = ON;`
- UUIDs are strings (Prisma generates them application-side)
- DateTime stored as TEXT (ISO 8601), Prisma handles conversion
- For concurrent writes, WAL mode is essential

---

## Execution Order

Build sprint by sprint. After each sprint, test the acceptance criteria before moving to the next.
The user wants to review after each sprint before continuing.

**Sprint 0** → **Sprint 1** → **Sprint 2** → **Sprint 3** → **Sprint 4** → **Sprint 5** → **Sprint 6** → **Sprint 7** → **Sprint 8**

Sprint 6 = first working end-to-end pipeline.
Sprint 8 = production-ready MVP.
