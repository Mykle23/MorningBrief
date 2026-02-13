# MorningBrief — Execution Plan

> Detailed step-by-step implementation plan, structured by sprints with
> clear deliverables, acceptance criteria, and dependencies.
>
> **Approach:** Walking Skeleton first — get the entire pipeline working
> end-to-end before adding management layers or polish.
>
> **Stack:** Hono, Prisma, SQLite, Trigger.dev, better-auth, grammy, openai SDK

---

## Principles

1. **End-to-end first, features second.** A working pipeline that fetches one
   video, summarizes it, and sends a Telegram message is worth more than a
   perfect auth system with nothing behind it.
2. **Every sprint produces something testable.** No sprint ends with "infrastructure
   only" — there's always a visible output.
3. **Buy, don't build.** If a library or service does it, use it. Only write code
   where it's your unique value.
4. **One source of truth.** Database schema is defined once in Prisma, types
   are inferred from it, never duplicated.

---

## Services & Libraries (Decisions)

### Use NOW (Phase 1)

| What | Solution | Replaces |
|:---|:---|:---|
| Auth | `better-auth` + Prisma adapter | bcrypt + JWT + middleware + 5 files |
| HTTP Framework | Hono + `@hono/zod-validator` | Express + async-handler |
| ORM | Prisma | Drizzle (familiarity wins) |
| Job Scheduling | Trigger.dev | node-cron + scheduler.ts + locking + retry + catch-up |
| AI Client | `openai` SDK (baseURL → MultiRouter AI) | Custom HTTP client |
| YouTube RSS | `rss-parser` | fast-xml-parser + manual parsing |
| YouTube Transcripts | `youtube-transcript` | — |
| Telegram Bot | `grammy` | — |
| Validation | Zod | — |
| Logging | Pino | — |
| Rate Limiting | `p-limit` | — |

### Use LATER (Phase 2+)

| What | Solution | When |
|:---|:---|:---|
| Email delivery | Resend | Phase 2 |
| Email templates | React Email | Phase 2 |
| Error monitoring | Sentry (free tier) | Production launch |
| Uptime + logs | BetterStack (free tier) | Production launch |
| Deployment | Coolify (evaluate) | When self-hosting |

---

## Dependencies Map

```
Sprint 0: Scaffold (Hono + Prisma + Trigger.dev + better-auth)
    │
    ├──→ Sprint 1: Database Schema (Prisma) + Seed
    │        │
    │        ├──→ Sprint 2: YouTube Plugin (rss-parser + transcript)
    │        │        │
    │        │        └──→ Sprint 3: Content Fetcher Job (Trigger.dev)
    │        │                 │
    │        │                 └──→ Sprint 4: AI Summarizer (openai SDK + caching)
    │        │                          │
    │        │                          └──→ Sprint 5: Digest Builder + Telegram Delivery
    │        │                                   │
    │        │                                   └──→ Sprint 6: Digest Job (FULL PIPELINE)
    │        │
    │        └──→ Sprint 7: CRUD API (Topics, Sources, Digests)
    │
    └──→ Sprint 8: Docker, Cleanup Job, Docs

Sprint 6 = First working end-to-end pipeline
Sprint 8 = Production-ready MVP
```

---

## Sprint 0 — Project Scaffold

**Goal:** Bootable Hono app with TypeScript, Prisma, SQLite, better-auth,
Trigger.dev initialized, Pino logging, Zod env validation. Zero business logic.

### Steps

| # | Task | Done when |
|:--|:-----|:----------|
| 0.1 | Init project: `pnpm init`, `tsconfig.json` (strict), ESLint flat config | `pnpm build` compiles with zero errors |
| 0.2 | Install core deps: `hono`, `@hono/node-server`, `@hono/zod-validator`, `prisma`, `@prisma/client`, `better-auth`, `pino`, `zod`, `dotenv` | Deps installed |
| 0.3 | Install dev deps: `typescript`, `tsx`, `@types/*`, `prisma` CLI | Dev deps installed |
| 0.4 | Create env validation with Zod | `src/config/env.ts` exports typed config |
| 0.5 | Create `.env.example` with all vars | Documented, copy-paste ready |
| 0.6 | Setup Pino logger | `logger.info("test")` outputs structured JSON |
| 0.7 | Setup Hono app with middleware (cors, secure headers, error handler) | `GET /api/v1/health` returns `{ status: "ok" }` |
| 0.8 | Setup single `AppError` class | `throw new AppError(404, "Not found")` works |
| 0.9 | Setup better-auth with Prisma adapter | Auth routes mounted at `/api/v1/auth/*` |
| 0.10 | Init Trigger.dev project (`npx trigger.dev@latest init`) | Trigger.dev connected, dev server works |
| 0.11 | Setup server entry + npm scripts: `dev`, `build`, `start`, `db:push`, `db:seed` | `pnpm dev` starts everything |

### Environment Variables (.env.example)

```env
# Server
PORT=3001
NODE_ENV=development
LOG_LEVEL=info

# Database
DATABASE_URL=file:./data/morningbrief.db

# AI Gateway
MULTIROUTER_URL=http://localhost:3000
MULTIROUTER_API_KEY=

# Telegram
TELEGRAM_BOT_TOKEN=

# Auth (better-auth)
BETTER_AUTH_SECRET=change-me-to-a-random-32-char-string

# Trigger.dev
TRIGGER_SECRET_KEY=
```

### Acceptance Criteria

```bash
pnpm dev
# → Hono server starts on configured PORT
# → GET /api/v1/health returns { status: "ok" }
# → POST /api/v1/auth/sign-up creates a user
# → POST /api/v1/auth/sign-in returns a session
# → Trigger.dev dev server connected
# → Structured JSON logs in terminal
```

---

## Sprint 1 — Database Schema + Seeding

**Goal:** All tables created via Prisma. Global sources model. Summary caching table.
Seed script with test data.

### Steps

| # | Task | Done when |
|:--|:-----|:----------|
| 1.1 | Define Prisma schema: users (extended with language, summaryLength, userContext, telegramChatId) | `prisma db push` creates users table with custom fields + better-auth fields |
| 1.2 | Define `topics` table (with lastDigestAt, aiInstructions, triggerScheduleId) | Table created |
| 1.3 | Define `sources` table (GLOBAL: no userId, UNIQUE(pluginName, externalId), consecutiveFailures) | Table created |
| 1.4 | Define `userSources` table (user subscribes to global source) | Table with UNIQUE(userId, sourceId) |
| 1.5 | Define `topicSources` junction table | Composite PK(topicId, sourceId) |
| 1.6 | Define `contentItems` table (GLOBAL: belongs to source, UNIQUE(sourceId, externalId)) | Table created |
| 1.7 | Define `summaries` table (cached: UNIQUE(contentItemId, language, length, instructionsHash)) | Table created |
| 1.8 | Define `digests` + `digestItems` tables | Tables created with FK to summaries |
| 1.9 | Run `prisma db push` | All tables exist in SQLite |
| 1.10 | Create seed script | 1 user, 2 topics, 3 global YouTube sources, subscriptions linked |

### Acceptance Criteria

```bash
npx prisma db push
# → SQLite file created at DATABASE_URL
# → All tables with correct columns and relations

pnpm db:seed
# → 1 test user
# → 2 topics: "Programming" (daily 07:00), "AI" (weekly Monday 09:00)
# → 3 YouTube sources (Fireship, ThePrimeagen, Theo) as global sources
# → User subscribed to all 3
# → Sources assigned to topics
```

---

## Sprint 2 — YouTube Plugin

**Goal:** Given a YouTube channel ID, fetch recent videos via RSS and extract
transcripts. Returns `ContentItem[]`.

### Steps

| # | Task | Done when |
|:--|:-----|:----------|
| 2.1 | Define `SourcePlugin` interface and `ContentItem` type | `src/plugins/plugin.interface.ts` exported |
| 2.2 | Install deps: `rss-parser`, `youtube-transcript`, `p-limit` | Deps installed |
| 2.3 | Implement YouTube RSS fetcher using `rss-parser` | Given channelId → returns parsed video list |
| 2.4 | Implement YouTube transcript extractor with fallback chain | Given videoId → returns transcript or empty string |
| 2.5 | Implement `YouTubePlugin` class (implements `SourcePlugin`) | `fetchContent()` returns ContentItem[] with transcripts |
| 2.6 | Implement `validateSource()` for channel IDs | Validates by fetching RSS feed. Returns channel name |
| 2.7 | Handle all edge cases | No transcript → empty content. RSS down → empty array + log. Future dates → filtered |

### Acceptance Criteria

```typescript
const plugin = new YouTubePlugin();

const validation = await plugin.validateSource("UCsBjURrPoezykLs9EqgamOA");
// → { isValid: true, name: "Fireship" }

const items = await plugin.fetchContent(fireshipsource, thirtyDaysAgo);
// → ContentItem[] with titles, URLs, transcripts
// → Each has externalId (video ID), contentType: "video"
```

---

## Sprint 3 — Content Fetcher Job (Trigger.dev)

**Goal:** A Trigger.dev scheduled task that fetches content from ALL active global
sources every 4 hours. No AI, no users — just populate the content_items table.

### Steps

| # | Task | Done when |
|:--|:-----|:----------|
| 3.1 | Create `content-fetcher` Trigger.dev task | Task registered and visible in Trigger.dev dashboard |
| 3.2 | Query all active sources from DB | Sources with isActive=true and consecutiveFailures < 5 |
| 3.3 | Fetch content for each source using p-limit (concurrency: 5) | All sources fetched with rate limiting |
| 3.4 | Deduplicate via Prisma upsert (UNIQUE constraint) | Existing items skipped, new items inserted |
| 3.5 | Update `source.lastFetchedAt` on success, increment `consecutiveFailures` on failure | Failure tracking works |
| 3.6 | Schedule task: every 4 hours | `schedules.task({ cron: "0 */4 * * *" })` |
| 3.7 | Test with real YouTube channels | Trigger manually → content_items appear in DB |

### Acceptance Criteria

```
1. Trigger content-fetcher manually via Trigger.dev dashboard
2. → Fetches RSS for all seeded sources (Fireship, ThePrimeagen, Theo)
3. → New videos appear in content_items table
4. → source.lastFetchedAt updated
5. → Trigger again → no duplicates created (upsert works)
6. → A source with bad channel ID → consecutiveFailures incremented, others unaffected
```

---

## Sprint 4 — AI Summarizer

**Goal:** Given a `ContentItem`, produce an AI-generated summary via openai SDK
pointing at MultiRouter AI. Summaries are cached in the `summaries` table.

### Steps

| # | Task | Done when |
|:--|:-----|:----------|
| 4.1 | Install `openai` SDK | Dep installed |
| 4.2 | Create openai client with `baseURL = MULTIROUTER_URL` | `src/config/ai.ts` exports configured client |
| 4.3 | Implement prompt builder (3-level: account + topic + content type) | `src/core/prompt-builder.ts` builds system+user prompts |
| 4.4 | Implement content chunker (split on sentence boundaries) | `src/core/chunker.ts` splits text into ~1500 token chunks |
| 4.5 | Implement summary cache lookup | Check `summaries` table before calling AI |
| 4.6 | Implement `summarizeItem()` | Direct for short content, hierarchical for long content |
| 4.7 | Implement `instructionsHash` generation | SHA-256 of (userContext + topicInstructions), null if both empty |
| 4.8 | Calculate `timeSavedSeconds` | video.duration - estimatedReadTime(summary) |
| 4.9 | Handle failures: AI down → return null, rate limit → Trigger.dev handles retry | Graceful degradation |
| 4.10 | Test with real MultiRouter AI | Summarize a real Fireship transcript, result is useful |

### Acceptance Criteria

```typescript
const result = await summarizeItem(contentItem, userPrefs, topicInstructions);
// → { summaryId: "...", summary: "React 21 introduces...", timeSavedSeconds: 540 }
// → Summary record created in DB

// Call again with same params:
// → Cache hit, no AI call, same summaryId returned

// Call with different language:
// → Cache miss, new AI call, new summary record
```

---

## Sprint 5 — Digest Builder + Telegram Delivery

**Goal:** Format summaries into Telegram messages and deliver them. Bot linking
via deep links.

### Steps

| # | Task | Done when |
|:--|:-----|:----------|
| 5.1 | Install `grammy` | Dep installed |
| 5.2 | Implement Telegram formatter (HTML mode) | `formatForTelegram(items, summaries)` → string with header, items, footer |
| 5.3 | Implement message splitter (4096 char limit) | `splitMessage(text)` → string[], splits at item boundaries |
| 5.4 | Create grammy bot instance with validation on startup | Bot online, invalid token → graceful error |
| 5.5 | Implement `/start TOKEN` deep link handler | Bot verifies signed JWT, saves chatId to user, confirms link |
| 5.6 | Implement deep link URL generation route | `GET /api/v1/delivery/telegram/link` → returns `https://t.me/BotName?start=SIGNED_TOKEN` |
| 5.7 | Implement `sendDigest(chatId, messages)` | Sends message(s) with HTML parse mode, 1s delay between parts, handles 403 |
| 5.8 | Implement digest builder | `buildDigest(topic, items, summaries)` → creates digest + digest_items records |
| 5.9 | Test with real Telegram bot | Link account → send test digest → formatted message appears |

### Bot Commands

```
/start TOKEN    — Auto-link via deep link (TOKEN is signed JWT)
/start          — Welcome message + link instructions
/unlink         — Unlink this chat
/status         — Show linked account info
```

### Acceptance Criteria

```
1. Start server → bot comes online
2. GET /api/v1/delivery/telegram/link → get deep link URL
3. Click URL → Telegram opens → bot receives /start TOKEN → "Account linked!"
4. Send test digest → formatted message in Telegram
5. Message has clickable links, timestamps, time saved metric
6. Long digest → automatically split into multiple messages
```

---

## Sprint 6 — Digest Job (FULL PIPELINE)

**Goal:** A Trigger.dev task that builds and delivers digests per topic schedule.
This is where the ENTIRE pipeline works end-to-end.

### Steps

| # | Task | Done when |
|:--|:-----|:----------|
| 6.1 | Create `digest-builder` Trigger.dev task | Task registered |
| 6.2 | Implement job logic: query new items → summarize (with cache) → build digest → deliver | Full pipeline |
| 6.3 | Implement schedule creation when topic is created | `POST /api/v1/topics` creates Trigger.dev schedule |
| 6.4 | Implement schedule update when topic changes | `PATCH /api/v1/topics/:id` updates schedule |
| 6.5 | Implement schedule deletion when topic is deleted | `DELETE /api/v1/topics/:id` deletes schedule |
| 6.6 | Update `topic.lastDigestAt` after successful delivery | Next run only gets content since this timestamp |
| 6.7 | Handle empty digest (no new items) | Skip silently, don't send empty message |
| 6.8 | Full end-to-end test | Seed data → content-fetcher runs → digest-builder runs → Telegram message received |

### Digest Job Logic

```typescript
// Trigger.dev task
export const digestBuilderTask = task({
  id: "digest-builder",
  run: async (payload: { topicId: string }) => {
    const topic = await prisma.topic.findUnique({ where: { id: payload.topicId } });
    if (!topic || !topic.isActive) return;

    const user = await prisma.user.findUnique({ where: { id: topic.userId } });
    if (!user) return;

    // 1. Get sources for this topic
    const topicSources = await prisma.topicSource.findMany({
      where: { topicId: topic.id },
      include: { source: true },
    });

    // 2. Query new content since last digest
    const since = topic.lastDigestAt ?? subDays(new Date(), 7);
    const sourceIds = topicSources.map(ts => ts.sourceId);

    const newItems = await prisma.contentItem.findMany({
      where: {
        sourceId: { in: sourceIds },
        publishedAt: { gt: since },
      },
      orderBy: { publishedAt: "desc" },
      take: 20, // max items per digest
    });

    if (newItems.length === 0) return; // nothing new

    // 3. Summarize each item (with caching)
    const itemSummaries = [];
    for (const item of newItems) {
      const summary = await summarizeItem(item, user, topic.aiInstructions);
      itemSummaries.push({ item, summary });
    }

    // 4. Build digest record
    const digest = await prisma.digest.create({
      data: {
        userId: user.id,
        topicId: topic.id,
        itemCount: newItems.length,
        totalTimeSaved: itemSummaries.reduce((acc, is) => acc + (is.summary?.timeSavedSeconds ?? 0), 0),
        periodStart: since,
        periodEnd: new Date(),
        status: "pending",
        digestItems: {
          create: itemSummaries.map(is => ({
            contentItemId: is.item.id,
            summaryId: is.summary?.id ?? null,
          })),
        },
      },
    });

    // 5. Format and deliver
    const messages = formatForTelegram(topic, itemSummaries, digest);
    if (user.telegramChatId) {
      await sendDigest(user.telegramChatId, messages);
      await prisma.digest.update({
        where: { id: digest.id },
        data: { status: "delivered", deliveredVia: "telegram", deliveredAt: new Date() },
      });
    }

    // 6. Update topic
    await prisma.topic.update({
      where: { id: topic.id },
      data: { lastDigestAt: new Date() },
    });
  },
});
```

### Acceptance Criteria

```
THE FULL PIPELINE TEST:

1. Seed: 1 user (Telegram linked), 1 topic "Programming" (daily 07:00),
   3 sources (Fireship, ThePrimeagen, Theo)
2. Content-fetcher runs → videos stored in content_items
3. Digest-builder runs for "Programming" topic:
   a. Queries content_items since lastDigestAt
   b. Summarizes each (via MultiRouter AI, caches results)
   c. Creates digest + digest_items records
   d. Formats Telegram message(s)
   e. Sends to user's Telegram
   f. Updates digest status to "delivered"
   g. Updates topic.lastDigestAt
4. User receives a formatted digest in Telegram with:
   - Topic name and date
   - Per-video: channel name, title, summary, link
   - Time saved metric
5. Running digest-builder again → "No new content" (deduplication works)
6. Summary cache test: trigger for second user with same language/length
   → summaries reused, no extra AI calls
```

---

## Sprint 7 — CRUD API

**Goal:** Full REST API for managing topics, sources, digests, and delivery.

### Steps

| # | Task | Done when |
|:--|:-----|:----------|
| 7.1 | Implement Topics CRUD | GET, POST (+ Trigger.dev schedule), PATCH (+ update schedule), DELETE (+ delete schedule) |
| 7.2 | Implement Sources: validate, subscribe, unsubscribe | POST validate, POST subscribe (find-or-create global), DELETE unsubscribe |
| 7.3 | Implement Topic Sources: assign/remove | POST assign, DELETE remove |
| 7.4 | Implement Digests API | GET list (paginated), GET detail, POST retry, POST trigger |
| 7.5 | Implement Delivery routes | GET telegram/link (deep link), DELETE telegram/unlink, GET status |
| 7.6 | Add Zod schemas for all request bodies | Every POST/PATCH validated |
| 7.7 | All routes behind better-auth session middleware | Unauthenticated → 401 |

### API Summary

```
# Auth (better-auth, auto-mounted)
POST   /api/v1/auth/sign-up
POST   /api/v1/auth/sign-in
POST   /api/v1/auth/sign-out
GET    /api/v1/auth/session

# Topics
GET    /api/v1/topics
POST   /api/v1/topics
PATCH  /api/v1/topics/:id
DELETE /api/v1/topics/:id

# Sources
GET    /api/v1/sources
POST   /api/v1/sources/validate
POST   /api/v1/sources/subscribe
DELETE /api/v1/sources/:id/unsubscribe

# Topic Sources
GET    /api/v1/topics/:topicId/sources
POST   /api/v1/topics/:topicId/sources
DELETE /api/v1/topics/:topicId/sources/:sourceId

# Digests
GET    /api/v1/digests
GET    /api/v1/digests/:id
POST   /api/v1/digests/:id/retry
POST   /api/v1/digests/trigger/:topicId

# Delivery
GET    /api/v1/delivery/telegram/link
DELETE /api/v1/delivery/telegram/unlink
GET    /api/v1/delivery/status

# System
GET    /api/v1/health
```

### Acceptance Criteria

```
Full user journey via curl:

1. Sign up → get session cookie
2. Create topic "Programming" with daily schedule
3. Validate "UCsBjURrPoezykLs9EqgamOA" → "Fireship"
4. Subscribe to Fireship
5. Assign Fireship to Programming topic
6. Get Telegram deep link → click → account linked
7. Manually trigger digest for Programming
8. Receive digest in Telegram
9. List digests → see delivered digest
10. Update topic schedule to weekly → Trigger.dev schedule updated
11. Delete source from topic → unassigned
```

---

## Sprint 8 — Docker, Cleanup, Documentation

**Goal:** Production-ready MVP. Dockerized. Content cleanup job. Documented.

### Steps

| # | Task | Done when |
|:--|:-----|:----------|
| 8.1 | Create Dockerfile (multi-stage build, Prisma generate in build) | `docker build` succeeds, image < 200MB |
| 8.2 | Create docker-compose.yml | `docker compose up` starts MorningBrief |
| 8.3 | Create `content-cleaner` Trigger.dev task (weekly) | Truncates old transcripts, deactivates dead sources |
| 8.4 | Add graceful shutdown | SIGTERM → stop bot, disconnect Prisma |
| 8.5 | Update README.md with final instructions | Quick start works for new user |
| 8.6 | Create .gitignore | node_modules, data/, .env, dist/ |
| 8.7 | End-to-end smoke test | Fresh clone → docker compose up → register → add sources → receive digest |

### Acceptance Criteria

```bash
git clone ... && cd MorningBrief
cp .env.example .env
# Edit .env: add TELEGRAM_BOT_TOKEN, MULTIROUTER_URL, TRIGGER_SECRET_KEY
docker compose up -d
# → Register, create topic, add channels, link Telegram, trigger digest
# → Receive digest in Telegram within 2 minutes
```

---

## Time Estimates

| Sprint | What | Estimated | Cumulative |
|:---|:---|:---:|:---:|
| Sprint 0 | Scaffold (Hono, Prisma, better-auth, Trigger.dev) | 2-3h | 3h |
| Sprint 1 | Database schema + seed | 1.5-2h | 5h |
| Sprint 2 | YouTube plugin | 3-4h | 9h |
| Sprint 3 | Content fetcher job | 1.5-2h | 11h |
| Sprint 4 | AI summarizer + caching | 3-4h | 15h |
| Sprint 5 | Digest builder + Telegram | 3-4h | 19h |
| Sprint 6 | Digest job (full pipeline) | 2-3h | 22h |
| Sprint 7 | CRUD API | 3-4h | 26h |
| Sprint 8 | Docker + cleanup + docs | 2-3h | 29h |
| **Total** | | **~24-29h** | |

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation | Sprint |
|:---|:---:|:---:|:---|:---:|
| youtube-transcript library breaks | Medium | High | Fallback to title+description. Always works without transcript | 2 |
| MultiRouter AI unavailable during dev | Low | High | Mock with hardcoded responses. openai SDK supports any base URL | 4 |
| Trigger.dev free tier limits | Very Low | Medium | 50K runs/month is 1600/day. Way more than needed | 3 |
| Prisma + SQLite concurrency | Medium | Medium | WAL mode. Migrate to PostgreSQL if needed | 1 |
| YouTube rate limits on RSS | Medium | Low | p-limit(5) concurrency. 200ms delay between fetches | 3 |
| better-auth breaking changes | Low | Medium | Pin version. Library is stable (26K stars) | 0 |
| Long transcripts exceed AI token limits | High | Medium | Chunker in Sprint 4. Hard limit on input size | 4 |
| Telegram message format errors | Medium | Low | HTML mode (more predictable than Markdown). grammy utilities | 5 |

---

## Senior Review Fixes Applied

This plan incorporates the following corrections from the architecture review:

| # | Fix | Where |
|:--|:---|:---|
| 1 | Sources are global (not per-user). Users subscribe to shared sources | Schema (Sprint 1) |
| 2 | Fetch and digest are separate Trigger.dev jobs | Sprint 3 + Sprint 6 |
| 3 | Summaries cached by (contentItem + language + length + instructionsHash) | Sprint 4, schema |
| 4 | User preferences promoted to real columns (not JSON) | Schema (Sprint 1) |
| 5 | API versioned: `/api/v1/` | All routes (Sprint 7) |
| 6 | Telegram linking via signed deep links (not in-memory codes) | Sprint 5 |
| 7 | `isConfigured()` removed from plugin interface | Sprint 2 |
| 8 | `lastDigestAt` added to topics table | Schema (Sprint 1) |
| 9 | Content cleaner job truncates old transcripts | Sprint 8 |
| 11 | Rate limiting on YouTube fetch via p-limit(5) | Sprint 3 |
