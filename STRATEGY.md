# MorningBrief — Product & Technical Strategy

> Personal content aggregator that centralizes YouTube, newsletters, and social feeds into
> AI-powered digests delivered on your schedule via Telegram or email.

---

## 1. Problem Statement

Keeping up with content from dozens of YouTube channels, newsletters, Twitter accounts,
and blogs is unsustainable. Content is scattered across platforms, each with its own
interface, notifications, and algorithms. The result: you fall behind, miss important
updates, and waste time context-switching between apps.

**MorningBrief solves this by:**

1. Centralizing all content sources into a single system
2. Using AI to generate concise, actionable summaries
3. Delivering digests on a configurable schedule via Telegram/email
4. Organizing everything by user-defined topics

---

## 2. Core Concepts

### 2.1 Users

- Multi-user from day one — each user has isolated data
- Authentication via `better-auth` (email/password, OAuth ready for future)
- Each user manages their own topics, subscriptions, delivery preferences, and schedule

### 2.2 Topics

Topics are user-defined categories with **independent schedules**. Each topic groups
related sources and produces its own digest.

```
User "Mykle"
├── Topic: "Programming" → daily at 07:00 CET
│   ├── YouTube: Fireship, ThePrimeagen, Theo
│   ├── Newsletter: bytes.dev, TLDR (future)
│   └── Twitter: @dan_abramov (future)
├── Topic: "Investments" → weekly, Monday at 09:00 CET
│   ├── YouTube: Graham Stephan, Andrei Jikh
│   └── Newsletter: Morning Brew (future)
└── Topic: "AI" → every 2 days at 08:00 CET
    ├── YouTube: Two Minute Papers, Yannic Kilcher
    └── Newsletter: The Batch (future)
```

**Rules:**

- A source CAN belong to multiple topics (a channel about "AI programming" fits both)
- Digest frequency is configurable per topic
- Each topic has its own AI instructions for tailored summaries
- Each topic produces its own digest

### 2.3 Sources (Global)

A source is a **global** content origin (e.g., the Fireship YouTube channel exists once
in the system, regardless of how many users follow it). Users **subscribe** to sources
and assign them to topics.

This is a critical design decision: sources are NOT owned by users. They are shared
entities. This means:
- Content is fetched **once** per source, not once per user
- Multiple users following the same channel don't duplicate fetches or storage
- Content items are global, summaries are per-user (personalized by preferences)

### 2.4 Content Items (Global)

The normalized unit of content. Regardless of where it comes from (YouTube, newsletter,
RSS), every piece of content is transformed into a `ContentItem` with a common shape.
Content items belong to a source, not to a user.

### 2.5 Summaries (Cached, Per-Parameters)

AI-generated summaries are cached by a combination of content item + language + length +
custom instructions. If two users request the same content with the same parameters,
the summary is reused — saving AI calls and cost.

### 2.6 Digests

The final output: a collection of summaries for new content since the last digest,
organized by topic, delivered via the user's preferred channel.

---

## 3. Architecture: Plugin System

### 3.1 Why Plugins

Each content source is fundamentally different — different APIs, authentication methods,
data formats, and rate limits. The plugin architecture provides:

- **Isolation**: each source is a self-contained module
- **Incremental growth**: add new sources without touching existing code (Open/Closed)
- **Shared contract**: all plugins return the same `ContentItem` shape
- **Independent testing**: each plugin is testable in isolation

### 3.2 Plugin Interface (Contract)

```typescript
interface SourcePlugin {
  readonly name: string;              // "youtube", "rss", "gmail"
  readonly displayName: string;       // "YouTube", "RSS Feed", "Gmail Newsletters"
  validateSource(input: string): Promise<SourceValidation>;
  fetchContent(source: Source, since: Date): Promise<ContentItem[]>;
}

interface ContentItem {
  sourceId: string;                   // which source produced this
  externalId: string;                 // unique ID from the origin platform
  title: string;
  url: string;
  author: string;
  publishedAt: Date;
  content: string;                    // text/transcript for AI summarization
  contentType: "video" | "article" | "newsletter" | "post";
  thumbnail?: string;
  duration?: number;                  // seconds, for videos
  metadata?: Record<string, unknown>; // source-specific extra data
}

interface SourceValidation {
  isValid: boolean;
  name?: string;                      // resolved name (channel name, blog title, etc.)
  error?: string;                     // why it failed
}
```

> Note: `isConfigured()` was removed from the interface. Configuration is validated
> at the source level, not the plugin level. A plugin like YouTube needs no credentials
> (public RSS), while Gmail needs per-user OAuth. This is handled in `validateSource()`
> and `fetchContent()` error handling, not as a global plugin check.

### 3.3 Two-Job Architecture (Decoupled Fetch & Digest)

Content fetching and digest generation are **separate jobs** with different schedules.
This is a critical architectural decision that prevents the fetch-summarize-deliver
pipeline from becoming a bottleneck.

```
JOB 1: Content Fetcher (runs every 4-6 hours, global)
┌──────────────────────────┐
│   Trigger.dev Cron Task  │
│   "content-fetcher"      │
│   Every 4h               │
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│   For each active source │
│   (global, not per user) │
│                          │
│   Rate limited: max 5    │
│   concurrent fetches     │
└────────────┬─────────────┘
             │
    ┌────────┼────────┐
    ▼        ▼        ▼
┌────────┐┌────────┐┌────────┐
│YouTube ││  RSS   ││ Gmail  │  ... plugins
│Plugin  ││Plugin  ││Plugin  │
└───┬────┘└───┬────┘└───┬────┘
    │         │         │
    └─────────┼─────────┘
              │  ContentItem[]
              ▼
┌──────────────────────────┐
│    Content Store (DB)    │
│    Deduplicate + persist │
│    NO summarization here │
└──────────────────────────┘


JOB 2: Digest Builder (runs per topic schedule)
┌──────────────────────────┐
│   Trigger.dev Cron Task  │
│   "digest-builder"       │
│   Per-topic schedule     │
│   (daily/weekly/custom)  │
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│   Query new content_items│
│   for topic's sources    │
│   since last digest      │
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│   AI Summarizer          │
│   (via MultiRouter AI +  │
│    openai SDK)           │
│                          │
│   Check summary cache →  │
│   If exists, reuse       │
│   If not, generate +     │
│   cache result           │
│                          │
│   3-level prompts:       │
│   Account → Topic →      │
│   Content type           │
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│   Digest Builder         │
│   Format + split msgs    │
│   Calculate time saved   │
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│   Delivery Layer         │
│   Telegram (Phase 1)     │
│   Email via Resend (P2)  │
└──────────────────────────┘
```

**Why two jobs instead of one:**

- **Fetch is fast** (RSS, no AI) and can run every 4 hours without issue
- **Never lose content** from YouTube's 15-item RSS feed (fetch frequently, digest on schedule)
- **Summarization only runs** for items the user will actually receive
- **If the AI is down during fetch**, content is still saved. Summarization happens later.
- **Global fetching** = 1 fetch per source, regardless of user count

---

## 4. Data Model (SQLite + Prisma)

### 4.1 Core Tables

```
users (managed partially by better-auth)
├── id              (TEXT, PK)
├── name            (TEXT)
├── email           (TEXT, UNIQUE)
├── emailVerified   (BOOLEAN)
├── image           (TEXT, nullable)
├── language        (TEXT, default "en")
├── summaryLength   (TEXT, default "medium" — "short" | "medium" | "detailed")
├── userContext     (TEXT, nullable — "I'm a software engineer focused on TypeScript")
├── telegramChatId  (TEXT, nullable)
├── createdAt       (DATETIME)
└── updatedAt       (DATETIME)
// + better-auth session/account tables (auto-generated)

topics
├── id              (TEXT, PK, UUID)
├── userId          (TEXT, FK → users.id)
├── name            (TEXT — "Programming", "Investments")
├── schedule        (TEXT — cron expression: "0 7 * * *")
├── timezone        (TEXT — "Europe/Madrid")
├── aiInstructions  (TEXT, nullable — "Focus on practical code examples")
├── isActive        (BOOLEAN, default true)
├── lastDigestAt    (DATETIME, nullable)
├── triggerScheduleId (TEXT, nullable — Trigger.dev schedule ID for updates/deletes)
├── createdAt       (DATETIME)
└── updatedAt       (DATETIME)

sources (GLOBAL — not owned by any user)
├── id              (TEXT, PK, UUID)
├── pluginName      (TEXT — "youtube", "rss", "gmail")
├── externalId      (TEXT — channel ID, feed URL, etc.)
├── displayName     (TEXT — "Fireship", "bytes.dev")
├── config          (TEXT, JSON — plugin-specific config)
├── isActive        (BOOLEAN, default true)
├── lastFetchedAt   (DATETIME, nullable)
├── consecutiveFailures (INTEGER, default 0)
├── createdAt       (DATETIME)
└── updatedAt       (DATETIME)
├── UNIQUE(pluginName, externalId)

user_sources (user subscribes to a source)
├── id              (TEXT, PK)
├── userId          (TEXT, FK → users.id)
├── sourceId        (TEXT, FK → sources.id)
├── createdAt       (DATETIME)
└── UNIQUE(userId, sourceId)

topic_sources (assign source to topic — topic already has userId)
├── topicId         (TEXT, FK → topics.id)
├── sourceId        (TEXT, FK → sources.id)
└── PK(topicId, sourceId)

content_items (GLOBAL — belongs to source, not user)
├── id              (TEXT, PK, UUID)
├── sourceId        (TEXT, FK → sources.id)
├── externalId      (TEXT — YouTube video ID, article URL, etc.)
├── title           (TEXT)
├── url             (TEXT)
├── author          (TEXT)
├── publishedAt     (DATETIME)
├── content         (TEXT — raw text/transcript, cleaned after 30 days)
├── contentType     (TEXT — "video", "article", "newsletter", "post")
├── thumbnail       (TEXT, nullable)
├── duration        (INTEGER, nullable, seconds)
├── metadata        (TEXT, JSON, nullable)
├── fetchedAt       (DATETIME)
└── UNIQUE(sourceId, externalId)

summaries (CACHED — reusable across users with same params)
├── id              (TEXT, PK, UUID)
├── contentItemId   (TEXT, FK → content_items.id)
├── language        (TEXT — "en", "es")
├── length          (TEXT — "short", "medium", "detailed")
├── instructionsHash (TEXT, nullable — hash of custom prompt, null = default)
├── summary         (TEXT)
├── timeSavedSeconds (INTEGER)
├── createdAt       (DATETIME)
└── UNIQUE(contentItemId, language, length, instructionsHash)

digests
├── id              (TEXT, PK, UUID)
├── userId          (TEXT, FK → users.id)
├── topicId         (TEXT, FK → topics.id)
├── itemCount       (INTEGER)
├── totalTimeSaved  (INTEGER, seconds)
├── deliveredVia    (TEXT — "telegram", "email", null if pending)
├── deliveredAt     (DATETIME, nullable)
├── periodStart     (DATETIME)
├── periodEnd       (DATETIME)
├── status          (TEXT — "pending", "summarizing", "delivered", "failed")
├── errorMessage    (TEXT, nullable)
├── createdAt       (DATETIME)
└── updatedAt       (DATETIME)

digest_items
├── digestId        (TEXT, FK → digests.id)
├── contentItemId   (TEXT, FK → content_items.id)
├── summaryId       (TEXT, FK → summaries.id)
└── PK(digestId, contentItemId)
```

### 4.2 Key Indexes

```
content_items(sourceId, publishedAt)         — recent content per source
content_items(sourceId, externalId)          — deduplication (covered by UNIQUE)
sources(pluginName, externalId)              — find-or-create source (covered by UNIQUE)
summaries(contentItemId, language, length)   — cache lookup
digests(userId, topicId, status)             — find pending/failed
digests(userId, createdAt)                   — list user's digests
topics(userId, isActive)                     — active topics per user
topic_sources(topicId)                       — sources for a topic
topic_sources(sourceId)                      — which topics use a source
user_sources(userId)                         — user's subscriptions
```

### 4.3 Key Design Decisions

1. **Sources are global**: Fireship exists once in the DB. Multiple users reference
   the same source record. Content items are fetched once, stored once.

2. **Summaries are cached**: A summary for (video X, language "en", length "medium",
   default instructions) is generated once and reused by all users with those params.
   Users with custom topic `aiInstructions` get a separate cached summary keyed by
   the hash of their instructions.

3. **User preferences are columns, not JSON**: `language`, `summaryLength`, and
   `userContext` are real columns on the `users` table so they can be queried and
   indexed. Future unknown preferences can use a JSON column if needed.

4. **`lastDigestAt` on topics**: Tracks when the last digest was generated for each
   topic. Used to determine the `since` boundary for new content queries.

5. **`consecutiveFailures` on sources**: After N consecutive fetch failures, the source
   is deactivated and the admin is notified. Prevents wasting resources on dead channels.

6. **`triggerScheduleId` on topics**: Reference to the Trigger.dev schedule, needed
   to update or delete the cron job when the topic's schedule changes.

7. **`content` field cleanup**: Raw transcripts are truncated to 500 chars after 30 days
   (once all referencing digests are delivered). Full content is only needed for
   summarization; after that, a preview suffices for the digest history.

---

## 5. YouTube Plugin — Deep Dive (Phase 1)

### 5.1 Content Fetching Strategy

**Primary: YouTube RSS Feeds (free, no API key, no quota)**

Each YouTube channel has a public RSS feed:
```
https://www.youtube.com/feeds/videos.xml?channel_id=CHANNEL_ID
```

- Returns the latest 15 videos
- No authentication required
- No rate limits (reasonable usage)
- Provides: video ID, title, author, published date, description, thumbnail
- Parsed via `rss-parser` library (3 lines of code)

**When the user adds a channel**, they provide a channel ID in the MVP.
Channel URL/handle resolution can be added later as a UX improvement.

**Rate limiting:** Max 5 concurrent RSS fetches using `p-limit` to avoid
IP-level throttling from YouTube.

### 5.2 Transcription Strategy

**Primary: `youtube-transcript` npm package**

- Extracts existing subtitles (manual or auto-generated) without API key
- Supports multiple languages
- Free, no quota

**Fallback chain:**
1. Try manual subtitles in user's preferred language
2. Try auto-generated subtitles in user's preferred language
3. Try manual subtitles in any language
4. Try auto-generated subtitles in any language
5. If no subtitles available → use video title + description only

### 5.3 Edge Cases

| Case | Handling |
|:---|:---|
| Video has no subtitles | Summarize based on title + description only. Flag in digest as "no transcript available" |
| Very long video (2+ hours) | Truncate transcript to first N characters (~8000 tokens). Summarize in chunks if needed |
| Video is music/no dialogue | Detect via heuristic (very short transcript, music keywords). Skip or note "music video" |
| Channel deleted/unavailable | Increment `consecutiveFailures`. After 5, deactivate source and log warning |
| RSS feed temporarily down | Skip this cycle. Increment failures. Next fetch cycle will catch up |
| Duplicate video (re-upload) | Deduplicate via `externalId` (YouTube video ID) + UNIQUE constraint |
| Premieres/scheduled videos | Ignore videos with `publishedAt` in the future |
| Shorts vs long-form | Include both but could be configurable in the future |

---

## 6. AI Summarization Strategy

### 6.1 Integration with MultiRouter AI

MorningBrief calls MultiRouter AI using the **OpenAI SDK** with a custom `baseURL`:

```typescript
import OpenAI from "openai";

const ai = new OpenAI({
  baseURL: process.env.MULTIROUTER_URL,
  apiKey: process.env.MULTIROUTER_API_KEY ?? "",
});
```

This reuses the existing round-robin, free-tier stacking, and provider failover.
It also means users can point `MULTIROUTER_URL` directly at OpenAI, Groq, or any
OpenAI-compatible API if they don't want to run MultiRouter AI.

### 6.2 Summary Caching

Before generating a summary, check the `summaries` table:

```
SELECT * FROM summaries
WHERE contentItemId = ? AND language = ? AND length = ? AND instructionsHash = ?
```

If a match exists, reuse it. If not, generate via AI and cache the result.

The `instructionsHash` is a SHA-256 of the combined topic `aiInstructions` + user
`userContext`. If both are null/default, the hash is null (shared across all default users).

### 6.3 Summarization Flow

```
1. For each new content item in the topic:
   a. Check summary cache → if hit, use cached summary
   b. If miss:
      - If content < 2000 tokens → summarize directly
      - If content > 2000 tokens → chunk → summarize chunks → summarize summaries
   c. Cache the new summary
2. Build per-item summaries (3-5 lines each)
3. Assemble final digest with all item summaries + links
4. Calculate total time saved
```

### 6.4 Prompt Strategy (3-Level)

```
SYSTEM PROMPT:
  "{userContext}"                          ← Account level
  "You are a content briefing assistant.
   Summarize content concisely for someone who wants to decide whether to
   consume the original. Preserve key facts, names, and actionable info.
   Always respond in {user.language}."

  "{topicInstructions}"                    ← Topic level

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

### 6.5 Edge Cases

| Case | Handling |
|:---|:---|
| MultiRouter AI is down | Content items already persisted by fetch job. Digest retried on next Trigger.dev run |
| Rate limit hit on all providers | Trigger.dev auto-retries with exponential backoff |
| Very long content (>20K tokens) | Hierarchical summarization: chunk → summarize → summarize summaries |
| Empty digest (no new content) | Don't send a digest. Optionally notify: "No new content this period" |
| Many items in one topic (50+) | Summarize top 20 most recent, note "and 30 more items" with links |
| Content in mixed languages | Summarize in user's preferred language, regardless of source language |
| AI produces poor summary | No automated quality check in MVP. Always include original link |

---

## 7. Delivery Layer

### 7.1 Telegram Bot (Phase 1 Primary)

**Setup flow (using Telegram deep links — zero friction):**
1. User creates account in MorningBrief
2. User clicks "Link Telegram" in the API → gets a URL: `https://t.me/MorningBriefBot?start=SIGNED_TOKEN`
3. The token is a short-lived JWT (10 min TTL) signed with the server secret
4. User clicks the link → Telegram opens → bot receives `/start SIGNED_TOKEN`
5. Bot verifies the token, extracts userId, saves chatId → link established
6. No manual codes, no storage needed, survives server restarts

**Message format (Telegram HTML):**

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

3 items · ⏱ ~47 min saved · Delivered at 07:00 CET
```

**Edge cases:**

| Case | Handling |
|:---|:---|
| Message exceeds 4096 chars | Split into multiple messages with "Part 1/N" headers |
| User blocks the bot | Detect via 403 error. Mark delivery as failed |
| Telegram API down | Trigger.dev auto-retries with backoff |
| User hasn't linked Telegram | Skip delivery, log warning |
| Multiple topics at same time | Send one message per topic, 1s delay between them |

### 7.2 Email (Phase 2)

- **Service:** Resend (free tier: 100 emails/day)
- **Templates:** React Email components (render to HTML)
- Same digest structure as Telegram but in rich HTML email format
- Unsubscribe link per topic

---

## 8. Job Scheduling (Trigger.dev)

### 8.1 Why Trigger.dev Instead of node-cron

Trigger.dev replaces the entire scheduler subsystem:

| Feature | node-cron (build yourself) | Trigger.dev (out of the box) |
|:---|:---|:---|
| Cron scheduling | Yes | Yes |
| Timezone support | Manual (luxon) | Built-in |
| Retry with backoff | Build yourself | Built-in |
| Concurrency control | Build yourself (locking) | Built-in |
| Job monitoring/logs | Build yourself | Dashboard included |
| Dynamic schedules | Build yourself | API: create/update/delete |
| Catch-up on missed runs | Build yourself | Built-in |
| Survives server restart | Build yourself | Stateless (managed externally) |

### 8.2 Tasks

**Task 1: `content-fetcher`**
- Runs every 4 hours (global, not per user)
- Fetches all active sources
- Deduplicates and persists content items
- Rate limited: 5 concurrent fetches via p-limit
- No AI, no summarization

**Task 2: `digest-builder`**
- Runs per topic schedule (dynamic cron per topic)
- Queries new content items since `topic.lastDigestAt`
- Summarizes (with caching)
- Formats and delivers
- Updates `topic.lastDigestAt`

**Task 3: `content-cleaner`** (weekly)
- Truncates transcript content older than 30 days (once all digests delivered)
- Keeps first 500 chars as preview
- Deactivates sources with 5+ consecutive failures

### 8.3 Schedule Management

When a user creates/updates/deletes a topic:

```typescript
// Create topic → create Trigger.dev schedule
const schedule = await schedules.create({
  task: "digest-builder",
  cron: topic.schedule,           // "0 7 * * *"
  timezone: topic.timezone,       // "Europe/Madrid"
  externalId: topic.id,           // for updates/deletes
});
// Store schedule.id in topic.triggerScheduleId

// Update topic schedule → update Trigger.dev schedule
await schedules.update(topic.triggerScheduleId, {
  cron: newSchedule,
  timezone: newTimezone,
});

// Delete topic → delete Trigger.dev schedule
await schedules.del(topic.triggerScheduleId);
```

---

## 9. Authentication (better-auth)

### 9.1 Drop-in Auth

Authentication is handled entirely by `better-auth` with Prisma adapter:

```typescript
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "sqlite" }),
  emailAndPassword: { enabled: true },
});
```

This provides out of the box:
- User registration and login
- Session management (no JWT to manage manually)
- CSRF protection
- Rate limiting on auth endpoints
- Password hashing (bcrypt internally)

### 9.2 What We Don't Build

- No `password.ts` (better-auth handles hashing)
- No `jwt.ts` (better-auth uses sessions, not JWT)
- No `auth.service.ts` (better-auth IS the service)
- No `auth.middleware.ts` (better-auth provides session middleware)
- No rate limiting on login (better-auth handles it)

### 9.3 Future Expansion

better-auth supports plugins for:
- OAuth (Google, GitHub) — add when dashboard exists
- Two-factor authentication
- Email verification
- Magic links

---

## 10. Third-Party Services

### 10.1 Active (Phase 1)

| Service | Purpose | Free Tier |
|:---|:---|:---|
| **Trigger.dev** | Job scheduling, retries, monitoring | 50,000 runs/month |
| **better-auth** | Authentication (library, not SaaS) | Free (open source) |

### 10.2 Active (Phase 2)

| Service | Purpose | Free Tier |
|:---|:---|:---|
| **Resend** | Email delivery | 100 emails/day |
| **React Email** | Email templates in React | Free (open source) |

### 10.3 Planned (Future)

| Service | Purpose | Notes |
|:---|:---|:---|
| **Sentry** | Error monitoring, alerting | 5,000 errors/month free. Add when going to production |
| **BetterStack** | Uptime monitoring + centralized logs | 10 monitors free. Add when self-hosting |
| **Coolify** | Self-hosted PaaS (push-to-deploy, SSL, monitoring) | Free, open source. Evaluate for deployment |

---

## 11. Project Structure

```
src/
├── config/
│   ├── env.ts                        # Zod-validated environment variables
│   ├── database.ts                   # Prisma client setup
│   └── auth.ts                       # better-auth configuration
├── core/
│   ├── summarizer.ts                 # AI summarization via openai SDK → MultiRouter AI
│   ├── digest-builder.ts             # Assembles final digest from summaries
│   ├── chunker.ts                    # Content chunking for long transcripts
│   └── prompt-builder.ts             # 3-level prompt construction
├── jobs/
│   ├── content-fetcher.ts            # Trigger.dev task: fetch all sources
│   ├── digest-builder.job.ts         # Trigger.dev task: build + deliver digest
│   └── content-cleaner.ts            # Trigger.dev task: cleanup old transcripts
├── plugins/
│   ├── plugin.interface.ts           # SourcePlugin + ContentItem interfaces
│   └── youtube/
│       ├── youtube.plugin.ts         # SourcePlugin implementation
│       ├── youtube.rss.ts            # RSS feed fetching (via rss-parser)
│       └── youtube.transcript.ts     # Transcript extraction
├── delivery/
│   ├── delivery.interface.ts         # DeliveryPlugin interface
│   ├── formatters/
│   │   ├── telegram.formatter.ts     # Telegram HTML formatting
│   │   └── message-splitter.ts       # Split long messages (4096 char limit)
│   └── telegram/
│       ├── telegram.bot.ts           # grammy bot instance + commands
│       └── telegram.delivery.ts      # DeliveryPlugin implementation
├── routes/
│   ├── topic.route.ts                # CRUD for topics
│   ├── source.route.ts               # CRUD for sources + subscriptions
│   ├── digest.route.ts               # Digests list, detail, retry, trigger
│   ├── delivery.route.ts             # Telegram deep link generation
│   └── health.route.ts               # System health
├── prisma/
│   └── schema.prisma                 # Prisma schema definition
├── utils/
│   ├── errors.ts                     # Single AppError class
│   └── logger.ts                     # Pino logger setup
├── app.ts                            # Hono app setup (middleware, routes, auth)
└── main.ts                           # Server entry + Telegram bot startup
```

---

## 12. Tech Stack

| Category | Technology | Why |
|:---|:---|:---|
| **Runtime** | Node.js 20+ | Consistency with MultiRouter AI |
| **Language** | TypeScript 5.x (strict mode) | Type safety across the entire stack |
| **Framework** | Hono | Lightweight, TypeScript-native, built-in Zod validation |
| **Database** | SQLite | Zero infrastructure, easy backup, migrate to PostgreSQL later |
| **ORM** | Prisma | Familiar, excellent relations, auto-generated types |
| **AI Client** | openai SDK (baseURL → MultiRouter AI) | Standard SDK, zero custom HTTP code, provider-agnostic |
| **Job Scheduling** | Trigger.dev | Replaces scheduler, retries, locking, monitoring |
| **Telegram** | grammy | Modern Telegram Bot framework, middleware system |
| **Auth** | better-auth | Drop-in auth, Prisma adapter, OAuth-ready |
| **Validation** | Zod | Input validation + env config |
| **Logging** | Pino + pino-http | Fast structured JSON logging |
| **RSS Parsing** | rss-parser | Parse YouTube RSS feeds in 3 lines |
| **Transcripts** | youtube-transcript | Extract YouTube subtitles |
| **Security** | Hono built-in (cors, secure headers) | Standard hardening |
| **Email (Phase 2)** | Resend + React Email | Transactional email + React templates |
| **Error Monitoring (Future)** | Sentry | Error tracking + alerting |
| **Uptime/Logs (Future)** | BetterStack | Monitoring + centralized logs |

---

## 13. Phased Roadmap

### Phase 1 — MVP: YouTube + Telegram

**Goal:** End-to-end flow working for a single source type and delivery channel.

- [ ] Project setup (Hono, TypeScript, Prisma, SQLite)
- [ ] Auth via better-auth (register, login, sessions)
- [ ] Plugin system (interface + YouTube plugin)
- [ ] YouTube plugin (rss-parser + youtube-transcript)
- [ ] Topic CRUD + Trigger.dev schedule management
- [ ] Source CRUD (global sources + user subscriptions + topic assignment)
- [ ] Content fetcher job (Trigger.dev, every 4h)
- [ ] AI Summarizer (openai SDK → MultiRouter AI + summary caching)
- [ ] Digest builder job (Trigger.dev, per-topic cron)
- [ ] Telegram delivery (grammy bot + deep link flow)
- [ ] Content cleaner job (weekly transcript truncation)
- [ ] Docker deployment
- [ ] README documentation

### Phase 2 — More Sources, More Delivery

- [ ] Generic RSS plugin (any blog or website with an RSS feed)
- [ ] Newsletter ingestion (email forwarding to a dedicated address)
- [ ] Email delivery via Resend + React Email templates
- [ ] Digest history and search API

### Phase 3 — Web Dashboard

- [ ] React frontend for managing topics and sources
- [ ] Digest viewer (read digests in the browser)
- [ ] Topic analytics (content volume, most active sources)
- [ ] Search across all past digests

### Phase 4 — Advanced Sources

- [ ] Gmail OAuth plugin (read newsletter subscriptions directly)
- [ ] Twitter/X or Bluesky plugin
- [ ] Reddit and Hacker News plugins
- [ ] Audio digest via TTS

---

## 14. API Endpoints (Phase 1)

### Auth (handled by better-auth)
```
POST   /api/v1/auth/sign-up              # Create account
POST   /api/v1/auth/sign-in              # Login
POST   /api/v1/auth/sign-out             # Logout
GET    /api/v1/auth/session              # Get current session
```

### Topics
```
GET    /api/v1/topics                     # List user's topics
POST   /api/v1/topics                     # Create topic (+ Trigger.dev schedule)
PATCH  /api/v1/topics/:id                 # Update topic (name, schedule, aiInstructions)
DELETE /api/v1/topics/:id                 # Delete topic (+ Trigger.dev schedule)
```

### Sources
```
GET    /api/v1/sources                    # List user's subscribed sources
POST   /api/v1/sources/validate           # Validate a source URL/ID
POST   /api/v1/sources/subscribe          # Subscribe to a source (find-or-create global source)
DELETE /api/v1/sources/:id/unsubscribe    # Unsubscribe from a source
```

### Topic Sources
```
GET    /api/v1/topics/:topicId/sources    # List sources assigned to topic
POST   /api/v1/topics/:topicId/sources    # Assign source to topic
DELETE /api/v1/topics/:topicId/sources/:sourceId  # Remove source from topic
```

### Digests
```
GET    /api/v1/digests                    # List user's digests (paginated)
GET    /api/v1/digests/:id                # Digest detail with item summaries
POST   /api/v1/digests/:id/retry          # Retry failed digest
POST   /api/v1/digests/trigger/:topicId   # Manual trigger
```

### Delivery
```
GET    /api/v1/delivery/telegram/link     # Get deep link URL for Telegram
DELETE /api/v1/delivery/telegram/unlink   # Unlink Telegram
GET    /api/v1/delivery/status            # Delivery config status
```

### System
```
GET    /api/v1/health                     # Server health + job status
```
