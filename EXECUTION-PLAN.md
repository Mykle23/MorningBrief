# MorningBrief — Execution Plan

> Detailed step-by-step implementation plan, structured by sprints with
> clear deliverables, acceptance criteria, and dependencies.
>
> Approach: **Walking Skeleton first** — get the entire pipeline working
> end-to-end before adding management layers, auth, or polish.

---

## Principles

1. **End-to-end first, features second.** A working pipeline that fetches one
   video, summarizes it, and sends a Telegram message is worth more than a
   perfect auth system with nothing behind it.
2. **Every sprint produces something testable.** No sprint ends with "infrastructure
   only" — there's always a visible output.
3. **Fail forward.** Every external dependency (YouTube, AI, Telegram) has a
   hardcoded fallback so development never blocks on a third-party issue.
4. **One source of truth.** Database schema is defined once in Drizzle, types
   are inferred from it, never duplicated.

---

## Dependencies Map

```
Sprint 0: Scaffold
    │
    ├──→ Sprint 1: Database Schema + Seeding
    │        │
    │        ├──→ Sprint 2: YouTube Plugin (fetch + transcript)
    │        │        │
    │        │        └──→ Sprint 3: AI Summarizer
    │        │                 │
    │        │                 └──→ Sprint 4: Digest Builder + Formatter
    │        │                          │
    │        │                          └──→ Sprint 5: Telegram Delivery
    │        │                                   │
    │        │                                   └──→ Sprint 6: Scheduler (FULL PIPELINE WORKING)
    │        │
    │        ├──→ Sprint 7: Authentication
    │        │
    │        └──→ Sprint 8: CRUD API (Topics, Sources, Digests)
    │
    └──→ Sprint 9: Integration, Docker, README

Sprint 6 = First working end-to-end pipeline (manual trigger)
Sprint 9 = Production-ready MVP
```

---

## Sprint 0 — Project Scaffold

**Goal:** Bootable Express app with TypeScript, Drizzle, SQLite, Pino logging,
and Zod env validation. Zero business logic, but the skeleton compiles and runs.

### Steps

| # | Task | File(s) | Done when |
|:--|:-----|:--------|:----------|
| 0.1 | Init project: `pnpm init`, `tsconfig.json` (strict), ESLint 9 flat config | `package.json`, `tsconfig.json`, `eslint.config.js` | `pnpm build` compiles with zero errors |
| 0.2 | Install core deps: express, drizzle-orm, better-sqlite3, pino, zod, helmet, cors, express-rate-limit, dotenv | `package.json` | All deps in package.json, `pnpm install` succeeds |
| 0.3 | Install dev deps: typescript, tsx, @types/*, drizzle-kit | `package.json` | Dev deps installed |
| 0.4 | Create env validation with Zod | `src/config/env.ts` | Importing `env` gives typed, validated config object |
| 0.5 | Create `.env.example` with all required vars | `.env.example` | Documented, copy-paste ready |
| 0.6 | Setup Pino logger | `src/utils/logger.ts` | `logger.info("test")` outputs structured JSON |
| 0.7 | Setup Express app with middleware stack (helmet, cors, rate-limit, json parser, pino-http, error handler) | `src/app.ts` | `GET /api/health` returns `{ status: "ok" }` |
| 0.8 | Setup async handler + custom error classes | `src/utils/async-handler.ts`, `src/utils/errors.ts` | AppError, NotFoundError, ValidationError exported |
| 0.9 | Setup server entry point | `src/main.ts` | `pnpm dev` starts server, logs "Server running on port X" |
| 0.10 | Add npm scripts: `dev`, `build`, `start`, `db:generate`, `db:migrate` | `package.json` | All scripts work |

### Acceptance Criteria

```bash
pnpm dev
# → Server starts on configured PORT
# → GET /api/health returns { status: "ok", timestamp: "..." }
# → Structured JSON logs in terminal
# → Invalid env vars → crash with clear Zod error
```

### Environment Variables (.env.example)

```env
# Server
PORT=3001
NODE_ENV=development
LOG_LEVEL=info

# Database
DATABASE_PATH=./data/morningbrief.db

# AI Gateway
MULTIROUTER_URL=http://localhost:3000
MULTIROUTER_API_KEY=

# Telegram
TELEGRAM_BOT_TOKEN=

# Auth
JWT_SECRET=change-me-to-a-random-32-char-string
```

---

## Sprint 1 — Database Schema + Seeding

**Goal:** All tables created via Drizzle migrations. A seed script populates
test data so subsequent sprints have something to work with.

### Steps

| # | Task | File(s) | Done when |
|:--|:-----|:--------|:----------|
| 1.1 | Setup Drizzle with better-sqlite3 + WAL mode + busy_timeout | `src/config/database.ts` | `db` instance exported, connects to SQLite file |
| 1.2 | Define `users` table | `src/db/schema.ts` | Table with id, username, passwordHash, email, telegramChatId, preferences, timestamps |
| 1.3 | Define `topics` table | `src/db/schema.ts` | Table with id, userId FK, name, schedule, scheduledAt, timezone, aiInstructions, isActive, timestamps |
| 1.4 | Define `sources` table | `src/db/schema.ts` | Table with id, userId FK, pluginName, externalId, displayName, config, isActive, timestamps |
| 1.5 | Define `topic_sources` junction table | `src/db/schema.ts` | Many-to-many with composite PK |
| 1.6 | Define `content_items` table | `src/db/schema.ts` | Table with UNIQUE(sourceId, externalId), all ContentItem fields |
| 1.7 | Define `digests` table | `src/db/schema.ts` | Table with status enum, periodStart/End, deliveredVia, timeSavedSeconds |
| 1.8 | Define `digest_items` junction table | `src/db/schema.ts` | digestId + contentItemId + itemSummary |
| 1.9 | Generate and run initial migration | `src/db/migrations/` | `pnpm db:generate && pnpm db:migrate` creates all tables |
| 1.10 | Create seed script with test data | `src/db/seed.ts` | 1 user, 2 topics, 3 YouTube sources, data in DB |

### Schema Refinements (from competitive analysis)

Add to `topics` table:
- `aiInstructions` (TEXT, nullable) — per-topic AI instructions (learned from Summate)

Add to `users.preferences` JSON:
- `language` — preferred summary language
- `summaryLength` — "short" | "medium" | "detailed"
- `userContext` — account-level AI context (e.g., "I'm a software engineer focused on TypeScript")

Add to `digests` table:
- `timeSavedSeconds` (INTEGER) — estimated time saved (learned from Sumlyze)

### Acceptance Criteria

```bash
pnpm db:generate && pnpm db:migrate
# → SQLite file created at DATABASE_PATH
# → All tables exist with correct columns
# → WAL mode enabled

pnpm db:seed
# → 1 test user in DB
# → 2 topics: "Programming" (daily), "AI" (weekly)
# → 3 YouTube sources linked to topics
```

---

## Sprint 2 — YouTube Plugin

**Goal:** Given a YouTube channel ID, fetch recent videos via RSS and extract
transcripts. Returns `ContentItem[]` ready for summarization.

### Steps

| # | Task | File(s) | Done when |
|:--|:-----|:--------|:----------|
| 2.1 | Define `SourcePlugin` interface and `ContentItem` type | `src/plugins/plugin.interface.ts` | Interfaces exported, usable by any plugin |
| 2.2 | Install deps: `fast-xml-parser`, `youtube-transcript` | `package.json` | Deps installed |
| 2.3 | Implement YouTube RSS fetcher | `src/plugins/youtube/youtube.rss.ts` | Given channelId → returns array of { videoId, title, author, publishedAt, description, thumbnail } |
| 2.4 | Implement YouTube channel resolver | `src/plugins/youtube/youtube.resolver.ts` | Given URL/handle/channelId → returns normalized channelId. Handles: `youtube.com/@handle`, `youtube.com/channel/ID`, raw ID |
| 2.5 | Implement YouTube transcript extractor | `src/plugins/youtube/youtube.transcript.ts` | Given videoId → returns transcript text. Fallback chain: manual → auto → empty string |
| 2.6 | Implement `YouTubePlugin` class (implements `SourcePlugin`) | `src/plugins/youtube/youtube.plugin.ts` | `fetchContent()` returns ContentItem[] with transcripts. `validateSource()` resolves and validates channel |
| 2.7 | Implement Plugin Manager | `src/core/plugin-manager.ts` | Registry pattern. `getPlugin("youtube")` returns YouTubePlugin. `fetchAllContent(sources, since)` orchestrates fetch across plugins |
| 2.8 | Write integration test: fetch real channel | `tests/youtube.test.ts` (manual) | Fetching Fireship returns recent videos with titles and transcripts |
| 2.9 | Handle all edge cases from FAILURE-ANALYSIS.md | Throughout | No transcript → empty content. RSS down → empty array + log. Future-dated videos → filtered out |

### Key Implementation Details

**RSS URL format:**
```
https://www.youtube.com/feeds/videos.xml?channel_id={CHANNEL_ID}
```

**Channel resolution strategy:**
```
Input: "https://www.youtube.com/@Fireship"
  → Fetch page HTML
  → Extract canonical channel URL or channel ID from meta tags
  → Cache result in source.config JSON

Input: "UCsBjURrPoezykLs9EqgamOA"
  → Use directly (validate by fetching RSS)

Input: "https://www.youtube.com/channel/UCsBjURrPoezykLs9EqgamOA"
  → Extract ID from URL path
```

**Transcript fallback chain:**
```
1. Try youtube-transcript with user's preferred language
2. Try youtube-transcript with 'en'
3. Try youtube-transcript with no language preference (auto-detect)
4. Return empty string (summary will use title + description only)

Each step: 10s timeout, catch all errors, log and continue
```

### Acceptance Criteria

```typescript
const plugin = new YouTubePlugin();

// Validate a channel
const validation = await plugin.validateSource("https://www.youtube.com/@Fireship");
// → { isValid: true, name: "Fireship", channelId: "UCsBjURrPoezykLs9EqgamOA" }

// Fetch content
const items = await plugin.fetchContent(source, new Date("2026-02-01"));
// → ContentItem[] with titles, URLs, transcripts (where available)
// → Each item has externalId (video ID), contentType: "video"
// → Items with publishedAt > since only
```

---

## Sprint 3 — AI Summarizer

**Goal:** Given a `ContentItem`, produce an AI-generated summary via MultiRouter AI.
Handles long content via chunking. Returns structured summary with timestamps.

### Steps

| # | Task | File(s) | Done when |
|:--|:-----|:--------|:----------|
| 3.1 | Create MultiRouter AI HTTP client | `src/core/multirouter-client.ts` | `sendChat(messages)` → returns string response. Handles errors, timeouts (60s), retries (3x) |
| 3.2 | Create token estimator utility | `src/utils/tokens.ts` | `estimateTokens(text)` → approximate token count (chars/4 heuristic is fine for MVP) |
| 3.3 | Implement content chunker | `src/core/chunker.ts` | `chunkContent(text, maxTokens)` → string[]. Splits on paragraph/sentence boundaries, not mid-word |
| 3.4 | Implement prompt builder | `src/core/prompt-builder.ts` | Builds system + user prompt. Incorporates: user context (account level), topic instructions, content type, preferred language, summary length |
| 3.5 | Implement summarizer core | `src/core/summarizer.ts` | `summarizeItem(item, userPrefs, topicInstructions)` → { summary, estimatedTimeSaved }. Handles short content (direct), long content (hierarchical chunking) |
| 3.6 | Implement summary post-processor | `src/core/summarizer.ts` | Extract key takeaways. For videos: detect timestamps in transcript and include as references (e.g., @3:20) |
| 3.7 | Handle all AI failure modes | `src/core/summarizer.ts` | MultiRouter down → return null (digest marks item as "unsummarized"). Rate limit → exponential backoff. Token limit → chunk. Garbage response → return as-is (MVP) |
| 3.8 | Test with real MultiRouter AI instance | Manual | Summarize a real Fireship video transcript. Output is coherent, useful, includes key points |

### Prompt Strategy (3-level, inspired by Summate)

```
SYSTEM PROMPT:
  "{userContext}"                          ← Account level (e.g., "I'm a software engineer")
  "You are a content briefing assistant.
   Summarize content concisely for someone who wants to decide whether to
   consume the original. Preserve key facts, names, and actionable info.
   Always respond in {user.language}."

  "{topicInstructions}"                    ← Topic level (e.g., "Focus on practical code examples")

USER PROMPT:
  "Summarize this {contentType} in {summaryLength}.
   Include the most important points and actionable takeaways.
   For videos, reference timestamps where key topics are discussed.

   Title: {title}
   Author: {author}
   Published: {publishedAt}
   Duration: {duration}

   Content:
   {content OR chunked_content}"
```

### Time Saved Calculation

```
For videos:
  timeSaved = video.duration - estimatedReadTime(summary)
  estimatedReadTime = wordCount(summary) / 200 * 60  // 200 wpm average

For articles:
  timeSaved = estimatedReadTime(originalContent) - estimatedReadTime(summary)
```

### Acceptance Criteria

```typescript
const summarizer = new Summarizer(multirouterClient);

const result = await summarizer.summarizeItem(contentItem, userPrefs, topicInstructions);
// → { summary: "React 21 introduces...", timeSavedSeconds: 540 }
// → summary is coherent, in user's preferred language
// → timeSavedSeconds is positive and reasonable

// Long content (>2000 tokens):
// → Automatically chunked and hierarchically summarized
// → Final summary is still concise (not a concatenation of chunk summaries)

// MultiRouter AI down:
// → Returns null after 3 retries
// → Logs error with context
```

---

## Sprint 4 — Digest Builder + Formatter

**Goal:** Given a topic's new content items and their summaries, build a
formatted digest ready for delivery. Output: structured data + formatted text.

### Steps

| # | Task | File(s) | Done when |
|:--|:-----|:--------|:----------|
| 4.1 | Implement digest builder | `src/core/digest-builder.ts` | `buildDigest(topic, items, summaries)` → creates digest record in DB, links content items, calculates total time saved |
| 4.2 | Implement Telegram formatter | `src/delivery/formatters/telegram.formatter.ts` | `formatForTelegram(digest, items, summaries)` → string (HTML parse mode). Handles: header, item blocks with summaries + links, footer with stats |
| 4.3 | Implement message splitter | `src/delivery/formatters/message-splitter.ts` | `splitMessage(text, maxLength)` → string[]. Splits at item boundaries (never mid-summary). Adds "Part 1/N" headers |
| 4.4 | Implement HTML escaper for Telegram | `src/delivery/formatters/telegram.formatter.ts` | All dynamic content (titles, summaries) escaped for Telegram HTML: `<`, `>`, `&` |
| 4.5 | Test with mock data | Manual | Formatted output looks like the example in STRATEGY.md. Message split works at 4096 chars |

### Digest Format (Telegram HTML)

```html
☀️ <b>Morning Brief — Programming</b>
📅 February 12, 2026

━━━━━━━━━━━━━━━━━━

📺 <b>Fireship</b> — "React 21 just dropped"
React 21 introduces server components by default, removes
useEffect in favor of a new reactive primitive, and cuts
bundle size by 40%. Worth watching if you use React daily.
⏱ @3:20 — Server components explained
⏱ @8:15 — New reactive primitive demo
🔗 <a href="https://youtu.be/xxxxx">Watch video</a>

━━━━━━━━━━━━━━━━━━

📺 <b>ThePrimeagen</b> — "I mass quit jobs again"
Prime discusses burnout in tech and why switching contexts
between streaming, content creation, and engineering led him
to simplify. Key takeaway: protect your deep work blocks.
🔗 <a href="https://youtu.be/yyyyy">Watch video</a>

━━━━━━━━━━━━━━━━━━

3 items · ⏱ ~47 min saved · Delivered at 07:00 CET
```

### Acceptance Criteria

```typescript
const digest = await digestBuilder.build(topic, contentItems, summaries);
// → Digest record in DB with status "pending_delivery"
// → digest_items entries created for each item
// → Total timeSavedSeconds calculated

const messages = telegramFormatter.format(digest);
// → string[] (1 or more messages, each ≤ 4096 chars)
// → HTML escaped properly
// → Links are clickable
// → Timestamps referenced where available
```

---

## Sprint 5 — Telegram Delivery

**Goal:** Send formatted digests to users via Telegram. Bot link flow working.

### Steps

| # | Task | File(s) | Done when |
|:--|:-----|:--------|:----------|
| 5.1 | Install grammy (Telegram bot framework) | `package.json` | Dep installed |
| 5.2 | Create Telegram bot instance + validation | `src/delivery/telegram/telegram.bot.ts` | Bot instance created on startup. Token validated. Bot info logged. If invalid token → graceful error, not crash |
| 5.3 | Implement `/start` command handler | `src/delivery/telegram/telegram.bot.ts` | User sends `/start` → bot replies with welcome + linking instructions |
| 5.4 | Implement `/link <code>` command handler | `src/delivery/telegram/telegram.bot.ts` | User sends `/link ABC123` → bot validates code, saves chatId to user record, confirms link |
| 5.5 | Implement link code generation | `src/delivery/telegram/telegram.service.ts` | `generateLinkCode(userId)` → random 6-char code, stored in memory (TTL 10 min) |
| 5.6 | Implement message sender | `src/delivery/telegram/telegram.service.ts` | `sendDigest(chatId, messages)` → sends message(s) with HTML parse mode. Handles: split messages, rate limiting (1s delay), 403 errors (user blocked bot) |
| 5.7 | Implement delivery plugin interface | `src/delivery/delivery.interface.ts` | `DeliveryPlugin` interface: `deliver(userId, digest, formattedMessages)` |
| 5.8 | Implement Telegram delivery plugin | `src/delivery/telegram/telegram.delivery.ts` | Implements DeliveryPlugin. Looks up user's chatId, sends messages, updates digest status |
| 5.9 | Handle all delivery failure modes | Throughout | No chatId → skip + log. Bot blocked → mark inactive. API down → retry 3x. Message too long → pre-split |
| 5.10 | Test end-to-end with real Telegram bot | Manual | Create bot via @BotFather, link your account, send a test digest |

### Bot Commands

```
/start          — Welcome message + instructions
/link <code>    — Link this Telegram chat to your MorningBrief account
/unlink         — Unlink this chat
/status         — Show linked account info and next scheduled digest
/digest         — Manually trigger a digest for all topics (debug/testing)
```

### Acceptance Criteria

```
1. Create bot via @BotFather → get token → set in .env
2. Start server → bot comes online
3. Send /start to bot → get welcome message
4. Call API to generate link code → get "ABC123"
5. Send /link ABC123 to bot → "Account linked successfully!"
6. Trigger test digest → receive formatted message in Telegram
7. Message has clickable links, proper formatting, no HTML errors
```

---

## Sprint 6 — Scheduler (FULL PIPELINE)

**Goal:** Automated scheduled digest generation. This is the sprint where the
ENTIRE pipeline works end-to-end without manual intervention.

### Steps

| # | Task | File(s) | Done when |
|:--|:-----|:--------|:----------|
| 6.1 | Install node-cron | `package.json` | Dep installed |
| 6.2 | Implement scheduler core | `src/core/scheduler.ts` | Loads active topics, creates cron jobs per topic, handles dynamic updates |
| 6.3 | Implement digest job | `src/core/digest-job.ts` | The main orchestration function. Steps: fetch → deduplicate → persist → summarize → build digest → deliver. Each step has error handling |
| 6.4 | Implement job locking | `src/core/scheduler.ts` | Per-topic lock prevents concurrent execution. Timeout after 10 min releases stale locks |
| 6.5 | Implement catch-up logic | `src/core/scheduler.ts` | On startup: find topics where lastDigestAt + schedule < now → trigger immediately |
| 6.6 | Implement retry logic for failed digests | `src/core/scheduler.ts` | On startup: find digests with status "summarizing" or "pending_delivery" → retry them |
| 6.7 | Start scheduler on server boot | `src/main.ts` | After Express starts, scheduler initializes and logs all scheduled jobs |
| 6.8 | Implement `/api/health` with scheduler status | `src/routes/health.route.ts` | Returns: active jobs, next execution times, last digest timestamps |
| 6.9 | Full end-to-end test | Manual | Add YouTube channels to seed data → wait for scheduled time → receive Telegram digest automatically |

### Digest Job Orchestration (the core pipeline)

```typescript
async function executeDigestJob(topic: Topic): Promise<void> {
  const log = logger.child({ topicId: topic.id, userId: topic.userId });
  
  // 1. Acquire lock
  if (!acquireLock(topic.id)) {
    log.warn("Job already running, skipping");
    return;
  }

  try {
    // 2. Get all active sources for this topic
    const sources = await getTopicSources(topic.id);
    if (sources.length === 0) { log.info("No sources"); return; }

    // 3. Determine period
    const since = topic.lastDigestAt ?? subDays(new Date(), 7);
    const until = new Date();

    // 4. Fetch content from all sources
    const allItems: ContentItem[] = [];
    for (const source of sources) {
      try {
        const plugin = pluginManager.getPlugin(source.pluginName);
        const items = await plugin.fetchContent(source, since);
        allItems.push(...items);
      } catch (err) {
        log.error({ sourceId: source.id, err }, "Source fetch failed, skipping");
        // Continue with other sources — never block the whole digest
      }
    }

    // 5. Deduplicate and persist
    const newItems = await persistNewItems(allItems); // INSERT OR IGNORE
    if (newItems.length === 0) {
      log.info("No new content");
      return;
    }

    // 6. Create digest record
    const digest = await createDigest(topic, since, until, newItems);

    // 7. Summarize each item
    const user = await getUser(topic.userId);
    const summaries: Map<string, string> = new Map();
    let totalTimeSaved = 0;

    for (const item of newItems) {
      try {
        const result = await summarizer.summarizeItem(
          item,
          user.preferences,
          topic.aiInstructions
        );
        if (result) {
          summaries.set(item.id, result.summary);
          totalTimeSaved += result.timeSavedSeconds;
        }
      } catch (err) {
        log.error({ itemId: item.id, err }, "Summarization failed, skipping item");
        // Item included in digest without summary (title + link only)
      }
    }

    // 8. Build formatted digest
    const formatted = digestBuilder.build(digest, newItems, summaries, totalTimeSaved);

    // 9. Deliver
    try {
      await deliveryManager.deliver(user, formatted);
      await updateDigestStatus(digest.id, "delivered");
    } catch (err) {
      log.error({ err }, "Delivery failed");
      await updateDigestStatus(digest.id, "failed", err.message);
    }

    // 10. Update topic lastDigestAt
    await updateTopicLastDigest(topic.id, until);

  } finally {
    releaseLock(topic.id);
  }
}
```

### Acceptance Criteria

```
CRITICAL TEST — The full pipeline:

1. Seed DB with: 1 user (Telegram linked), 1 topic "Programming" (daily 07:00),
   3 YouTube sources (Fireship, ThePrimeagen, Theo)
2. Start server
3. Scheduler logs: "Scheduled: Programming → daily at 07:00 CET"
4. At 07:00 (or manually trigger):
   a. Fetches RSS for 3 channels → finds new videos
   b. Extracts transcripts for each video
   c. Persists content items (deduplication works)
   d. Summarizes each item via MultiRouter AI
   e. Builds formatted Telegram message(s)
   f. Sends to user's Telegram chat
   g. Digest status = "delivered" in DB
5. User receives a well-formatted digest in Telegram with:
   - Topic name and date
   - Per-video: channel name, title, 3-5 line summary, link
   - Timestamp references where detected
   - Total items count and time saved
6. Running again immediately → "No new content" (deduplication works)
```

---

## Sprint 7 — Authentication

**Goal:** Simple username/password auth with JWT. Protects all API endpoints.
Register, login, middleware.

### Steps

| # | Task | File(s) | Done when |
|:--|:-----|:--------|:----------|
| 7.1 | Install bcrypt, jsonwebtoken + types | `package.json` | Deps installed |
| 7.2 | Implement password hashing utilities | `src/auth/password.ts` | `hashPassword(plain)` → hash. `verifyPassword(plain, hash)` → boolean. bcrypt rounds: 12 |
| 7.3 | Implement JWT utilities | `src/auth/jwt.ts` | `generateToken(userId)` → JWT string (24h expiry). `verifyToken(token)` → { userId } or throw |
| 7.4 | Implement auth service | `src/auth/auth.service.ts` | `register(username, password)` → user. `login(username, password)` → { token, user }. Validates uniqueness, password strength |
| 7.5 | Implement auth middleware | `src/auth/auth.middleware.ts` | Extracts Bearer token, verifies, attaches `req.user`. Returns 401 if invalid/missing |
| 7.6 | Implement auth routes | `src/routes/auth.route.ts` | `POST /api/auth/register`, `POST /api/auth/login`. Zod validation on inputs |
| 7.7 | Implement login rate limiting | `src/auth/auth.middleware.ts` | Max 5 attempts per 15 min per IP on login endpoint |
| 7.8 | Apply auth middleware to all `/api/*` routes (except auth + health) | `src/app.ts` | Unauthenticated requests to protected routes → 401 |

### Acceptance Criteria

```bash
# Register
curl -X POST /api/auth/register \
  -d '{"username":"mykle","password":"secure-password-123"}'
# → 201 { user: { id, username } }

# Login
curl -X POST /api/auth/login \
  -d '{"username":"mykle","password":"secure-password-123"}'
# → 200 { token: "eyJ...", user: { id, username } }

# Protected route without token
curl /api/topics
# → 401 { error: "Authentication required" }

# Protected route with token
curl /api/topics -H "Authorization: Bearer eyJ..."
# → 200 (user's topics)

# Wrong password 6 times
# → 429 { error: "Too many login attempts" }
```

---

## Sprint 8 — CRUD API

**Goal:** Full REST API for managing topics, sources, digests, and delivery config.
The user can now control everything via HTTP.

### Steps

| # | Task | File(s) | Done when |
|:--|:-----|:--------|:----------|
| 8.1 | Implement Topics CRUD | `src/routes/topic.route.ts` | GET (list), POST (create), PATCH (update), DELETE. Zod validation. All scoped to authenticated user |
| 8.2 | Implement Sources CRUD | `src/routes/source.route.ts` | GET (list by topic), POST (add to topic with validation), DELETE (remove from topic). Calls plugin.validateSource before adding |
| 8.3 | Implement Digests API | `src/routes/digest.route.ts` | GET (list, paginated), GET /:id (detail with items), POST /:id/retry (retry failed). Read-only except retry |
| 8.4 | Implement Telegram link API | `src/routes/delivery.route.ts` | POST /telegram/link (generate code), DELETE /telegram/unlink, GET /status |
| 8.5 | Implement manual digest trigger | `src/routes/digest.route.ts` | POST /api/digests/trigger/:topicId — manually trigger a digest for a topic (for testing, not for cron) |
| 8.6 | Implement source validation endpoint | `src/routes/source.route.ts` | POST /api/sources/validate — validates a URL/ID without adding it. Returns resolved name + channel info |
| 8.7 | Add Zod schemas for all request bodies | `src/validators/` | Every POST/PATCH has a Zod schema. Invalid input → 400 with clear error |
| 8.8 | Update scheduler to react to topic changes | `src/core/scheduler.ts` | When topic schedule is updated via API → scheduler updates the cron job dynamically |

### API Summary

```
POST   /api/auth/register                    # Create account
POST   /api/auth/login                       # Get JWT token

GET    /api/topics                            # List user's topics
POST   /api/topics                            # Create topic
PATCH  /api/topics/:id                        # Update (name, schedule, aiInstructions)
DELETE /api/topics/:id                        # Delete topic

GET    /api/topics/:topicId/sources           # List sources in topic
POST   /api/topics/:topicId/sources           # Add source (validate + link)
DELETE /api/topics/:topicId/sources/:sourceId # Remove source from topic

POST   /api/sources/validate                  # Validate URL before adding

GET    /api/digests                            # List digests (paginated)
GET    /api/digests/:id                        # Digest detail + items
POST   /api/digests/:id/retry                  # Retry failed digest
POST   /api/digests/trigger/:topicId           # Manual trigger

POST   /api/delivery/telegram/link             # Generate link code
DELETE /api/delivery/telegram/unlink           # Unlink Telegram
GET    /api/delivery/status                    # Delivery config status

GET    /api/health                             # System health + scheduler
```

### Acceptance Criteria

```
Full user journey via curl/Postman:

1. Register → get token
2. Create topic "Programming" with daily schedule
3. Validate "youtube.com/@Fireship" → get channel info
4. Add Fireship to topic
5. Add ThePrimeagen to topic
6. Generate Telegram link code
7. Send /link <code> to bot
8. Manually trigger digest
9. Receive digest in Telegram
10. List digests → see delivered digest with items
11. Update topic schedule to weekly → scheduler updates
12. Delete source → source removed from topic
```

---

## Sprint 9 — Integration, Docker, Documentation

**Goal:** Production-ready MVP. Dockerized. Documented. Ready for deployment
and GitHub launch.

### Steps

| # | Task | File(s) | Done when |
|:--|:-----|:--------|:----------|
| 9.1 | Create Dockerfile (multi-stage build) | `Dockerfile` | `docker build -t morningbrief .` succeeds. Image < 200MB |
| 9.2 | Create docker-compose.yml | `docker-compose.yml` | `docker compose up` starts MorningBrief. Volume for SQLite data persistence |
| 9.3 | Add graceful shutdown | `src/main.ts` | SIGTERM/SIGINT → stop scheduler, close DB, stop Express. No data loss |
| 9.4 | Add startup recovery | `src/main.ts` | On boot: SQLite integrity check, retry incomplete digests, schedule catch-up jobs |
| 9.5 | Add data retention job | `src/core/scheduler.ts` | Weekly: delete content_items older than configurable retention period (default 90 days) |
| 9.6 | Add DB backup job | `src/core/scheduler.ts` | Daily: copy SQLite file to `data/backups/morningbrief-YYYY-MM-DD.db`. Keep last 7 |
| 9.7 | Full error handling audit | All files | Every external call has timeout + retry. Every DB write has error handling. No unhandled promise rejections |
| 9.8 | Write README.md | `README.md` | Following MultiRouter AI pattern: why, quick start, API reference, configuration, how it works diagram, tech stack |
| 9.9 | Create .gitignore | `.gitignore` | node_modules, data/, .env, *.db, dist/ |
| 9.10 | End-to-end smoke test | Manual | Fresh clone → docker compose up → register → add sources → receive digest. Under 10 minutes |

### Docker Compose

```yaml
services:
  morningbrief:
    build: .
    ports:
      - "${PORT:-3001}:3001"
    volumes:
      - ./data:/app/data          # SQLite persistence + backups
    env_file:
      - .env
    restart: unless-stopped
```

### Acceptance Criteria

```bash
# From zero to working in under 5 minutes:
git clone https://github.com/Mykle23/MorningBrief.git
cd MorningBrief
cp .env.example .env
# Edit .env: add TELEGRAM_BOT_TOKEN, MULTIROUTER_URL
docker compose up -d

# Then via curl:
# Register, create topic, add channels, link Telegram, trigger digest
# → Receive AI-summarized YouTube digest in Telegram

# Server restart:
docker compose restart
# → No data loss, scheduler resumes, catch-up digests sent if needed
```

---

## Post-MVP: What Comes Next

After Sprint 9, the MVP is complete. These are future priorities ordered by impact:

| Priority | Feature | Effort | Impact |
|:---:|:---|:---:|:---:|
| 1 | RSS plugin (generic blogs/sites) | Small | High — doubles the sources available |
| 2 | Email delivery channel (Resend) | Small | High — reaches users without Telegram |
| 3 | Newsletter ingestion (forwarding to a dedicated address) | Medium | High — the #1 requested feature after YouTube |
| 4 | Web dashboard (React frontend) | Large | Medium — visual management of everything |
| 5 | Audio digest (TTS via browser or external API) | Medium | Medium — unique differentiator |
| 6 | Shared source fetching (global cache) | Medium | Medium — critical for scale beyond 10 users |
| 7 | Redis + BullMQ job queue | Medium | Medium — proper job processing at scale |
| 8 | External auth (Clerk/Auth0) | Small | Low — improves UX but not critical |
| 9 | Twitter/Bluesky plugin | Medium | Medium — depends on API costs |
| 10 | Hacker News / Reddit plugin | Small | Medium — highly requested by developers |

---

## Time Estimates

| Sprint | Estimated Effort | Cumulative |
|:---|:---|:---|
| Sprint 0 — Scaffold | 2-3 hours | 3h |
| Sprint 1 — Database | 2-3 hours | 6h |
| Sprint 2 — YouTube Plugin | 4-6 hours | 12h |
| Sprint 3 — AI Summarizer | 3-5 hours | 17h |
| Sprint 4 — Digest Builder | 2-3 hours | 20h |
| Sprint 5 — Telegram Delivery | 3-5 hours | 25h |
| Sprint 6 — Scheduler | 3-4 hours | 29h |
| Sprint 7 — Authentication | 2-3 hours | 32h |
| Sprint 8 — CRUD API | 4-6 hours | 38h |
| Sprint 9 — Docker + Docs | 3-4 hours | 42h |

**Total estimated: ~40-45 hours of focused development.**

With consistent work sessions, that's approximately 2-3 weeks to a production-ready MVP.

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation | Sprint |
|:---|:---:|:---:|:---|:---:|
| youtube-transcript library breaks | Medium | High | Fallback to title+description. Keep fork option ready | 2 |
| MultiRouter AI unavailable during dev | Low | High | Mock the AI client with hardcoded responses for dev | 3 |
| Telegram Bot API changes | Very Low | Medium | grammy abstracts most changes. Pin version | 5 |
| SQLite contention with multiple users | Medium | Medium | WAL mode + busy_timeout. Monitor, migrate if needed | 1 |
| YouTube channel resolution fails for handles | Medium | Low | Accept raw channel IDs as fallback. Cache resolutions | 2 |
| AI summaries are low quality | Medium | Medium | Iterate prompts. Low temperature. Include original links always | 3 |
| Long videos exceed token limits | High | Medium | Chunking implemented in Sprint 3. Hard limit on input size | 3 |
