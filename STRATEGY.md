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
- Authentication: simple username/password for MVP (external auth service planned)
- Each user manages their own sources, topics, delivery preferences, and schedule

### 2.2 Topics

Topics are user-defined categories that group related sources together.

```
User "Mykle"
├── Topic: "Programming"
│   ├── YouTube: Fireship, ThePrimeagen, Theo
│   ├── Newsletter: bytes.dev, TLDR
│   └── Twitter: @dan_abramov (future)
├── Topic: "Investments"
│   ├── YouTube: Graham Stephan, Andrei Jikh
│   └── Newsletter: Morning Brew
└── Topic: "AI"
    ├── YouTube: Two Minute Papers, Yannic Kilcher
    └── Newsletter: The Batch
```

**Rules:**

- A source CAN belong to multiple topics (a channel about "AI programming" fits both)
- Digest frequency is configurable per topic (e.g., "Programming" daily, "Investments" weekly)
- Each topic produces its own digest section (or a unified digest grouped by topic)

### 2.3 Sources

A source is any content origin the user subscribes to. Each source type is handled by
a **plugin** that implements a common interface.

### 2.4 Content Items

The normalized unit of content. Regardless of where it comes from (YouTube, newsletter,
RSS), every piece of content is transformed into a `ContentItem` with a common shape.

### 2.5 Digests

The final output: an AI-generated summary of all new content since the last digest,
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
  isConfigured(): boolean;            // has required credentials/config?
  validateSource(input: string): Promise<SourceValidation>;  // validate before adding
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

### 3.3 Plugin Manager

The Plugin Manager is responsible for:

1. Registering available plugins (manual registry, not auto-discovery for simplicity)
2. Routing fetch requests to the correct plugin based on source type
3. Handling plugin-level errors without crashing the system

### 3.4 System Flow

```
┌──────────────────────────┐
│        Scheduler         │
│  (cron per user/topic)   │
└────────────┬─────────────┘
             │  trigger
             ▼
┌──────────────────────────┐
│     Plugin Manager       │
│                          │
│  For each source in the  │
│  user's topic, call the  │
│  appropriate plugin      │
└────────────┬─────────────┘
             │
    ┌────────┼────────┐
    ▼        ▼        ▼
┌────────┐┌────────┐┌────────┐
│YouTube ││  RSS   ││ Gmail  │  ... future plugins
│Plugin  ││Plugin  ││Plugin  │
└───┬────┘└───┬────┘└───┬────┘
    │         │         │
    └─────────┼─────────┘
              │  ContentItem[]
              ▼
┌──────────────────────────┐
│    Content Store (DB)    │
│                          │
│  Deduplicate + persist   │
│  new items only          │
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│    AI Summarizer         │
│  (via MultiRouter AI)    │
│                          │
│  Group by topic →        │
│  Chunk if needed →       │
│  Generate summaries      │
└────────────┬─────────────┘
             │  Digest
             ▼
┌──────────────────────────┐
│    Delivery Layer        │
│                          │
│  Telegram / Email        │
│  (pluggable, same        │
│   pattern as sources)    │
└──────────────────────────┘
```

---

## 4. Data Model (SQLite + Drizzle ORM)

### 4.1 Core Tables

```
users
├── id              (TEXT, PK, UUID)
├── username        (TEXT, UNIQUE)
├── passwordHash    (TEXT)
├── email           (TEXT, UNIQUE, nullable)
├── telegramChatId  (TEXT, nullable)
├── preferences     (TEXT, JSON — default summary length, language, etc.)
├── createdAt       (INTEGER, unix timestamp)
└── updatedAt       (INTEGER, unix timestamp)

topics
├── id              (TEXT, PK, UUID)
├── userId          (TEXT, FK → users.id)
├── name            (TEXT — "Programming", "Investments")
├── schedule        (TEXT — "daily", "weekly", or cron expression)
├── scheduledAt     (TEXT — "07:00", "monday 09:00")
├── timezone        (TEXT — "Europe/Madrid")
├── isActive        (INTEGER, boolean)
├── createdAt       (INTEGER)
└── updatedAt       (INTEGER)

sources
├── id              (TEXT, PK, UUID)
├── userId          (TEXT, FK → users.id)
├── pluginName      (TEXT — "youtube", "rss", "gmail")
├── externalId      (TEXT — channel ID, feed URL, etc.)
├── displayName     (TEXT — "Fireship", "bytes.dev")
├── config          (TEXT, JSON — plugin-specific config)
├── isActive        (INTEGER, boolean)
├── createdAt       (INTEGER)
└── updatedAt       (INTEGER)

topic_sources (many-to-many)
├── topicId         (TEXT, FK → topics.id)
└── sourceId        (TEXT, FK → sources.id)

content_items
├── id              (TEXT, PK, UUID)
├── sourceId        (TEXT, FK → sources.id)
├── externalId      (TEXT — YouTube video ID, article URL, etc.)
├── title           (TEXT)
├── url             (TEXT)
├── author          (TEXT)
├── publishedAt     (INTEGER, unix timestamp)
├── content         (TEXT — raw text/transcript)
├── contentType     (TEXT — "video", "article", "newsletter", "post")
├── thumbnail       (TEXT, nullable)
├── duration        (INTEGER, nullable, seconds)
├── metadata        (TEXT, JSON, nullable)
├── fetchedAt       (INTEGER, unix timestamp)
└── UNIQUE(sourceId, externalId)

digests
├── id              (TEXT, PK, UUID)
├── userId          (TEXT, FK → users.id)
├── topicId         (TEXT, FK → topics.id)
├── summary         (TEXT — AI-generated summary)
├── itemCount       (INTEGER — how many items were summarized)
├── deliveredVia    (TEXT — "telegram", "email", null if pending)
├── deliveredAt     (INTEGER, nullable)
├── periodStart     (INTEGER — content from this timestamp...)
├── periodEnd       (INTEGER — ...to this timestamp)
├── status          (TEXT — "pending", "summarizing", "delivered", "failed")
├── errorMessage    (TEXT, nullable)
├── createdAt       (INTEGER)
└── updatedAt       (INTEGER)

digest_items (which items are included in each digest)
├── digestId        (TEXT, FK → digests.id)
├── contentItemId   (TEXT, FK → content_items.id)
└── itemSummary     (TEXT — individual item summary within the digest)
```

### 4.2 Key Indexes

```
content_items(sourceId, publishedAt)  — fast lookup of recent content per source
content_items(sourceId, externalId)   — deduplication
digests(userId, topicId, status)      — find pending/failed digests
topics(userId, isActive)              — active topics per user
```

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

**When the user adds a channel**, they can provide:
- A channel URL (`youtube.com/@Fireship`)
- A channel ID (`UCsBjURrPoezykLs9EqgamOA`)

The plugin resolves this to a channel ID and validates it exists.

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
| Channel deleted/unavailable | Mark source as inactive after X consecutive failures. Notify user |
| RSS feed temporarily down | Retry with exponential backoff. Skip for this digest cycle, include in next |
| Duplicate video (re-upload) | Deduplicate via `externalId` (YouTube video ID) |
| Premieres/scheduled videos | Ignore videos with `publishedAt` in the future |
| Shorts vs long-form | Include both but could be configurable in the future |

---

## 6. AI Summarization Strategy

### 6.1 Integration with MultiRouter AI

MorningBrief calls MultiRouter AI as an HTTP client:

```
MorningBrief → POST http://multirouter:3000/chat → AI Provider → Summary
```

This leverages the existing round-robin, free-tier stacking, and streaming capabilities.

### 6.2 Summarization Flow

```
1. Collect all new ContentItems for a topic since last digest
2. For each item:
   a. If content length < 2000 tokens → summarize directly
   b. If content length > 2000 tokens → chunk into ~1500 token segments,
      summarize each chunk, then summarize the summaries
3. Build per-item summaries (3-5 lines each)
4. Build topic-level overview (optional: "This week in Programming...")
5. Assemble final digest with all item summaries + links
```

### 6.3 Prompt Strategy

The AI prompt should be configurable per user (summary length, language, style), but
defaults to:

```
System: You are a content briefing assistant. Your job is to create concise,
informative summaries that help the reader decide if they want to consume the
original content. Always preserve key facts, names, and actionable information.

User: Summarize the following [video/article/newsletter] in [3-5 lines / 2 paragraphs].
Include the most important points and any actionable takeaways.

Title: {title}
Author: {author}
Content: {content}
```

### 6.4 Edge Cases

| Case | Handling |
|:---|:---|
| MultiRouter AI is down | Store content items as "pending summarization". Retry on next scheduler tick |
| Rate limit hit on all providers | Queue digests, process with exponential backoff |
| Very long content (>20K tokens) | Hierarchical summarization: chunk → summarize → summarize summaries |
| Empty digest (no new content) | Don't send a digest. Optionally notify: "No new content this period" |
| Many items in one topic (50+) | Summarize top 20 most recent, note "and 30 more items" with links |
| Content in mixed languages | Summarize in user's preferred language, regardless of source language |
| AI produces poor summary | No automated quality check in MVP. Future: validation step |

---

## 7. Delivery Layer

### 7.1 Telegram Bot (Phase 1 Primary)

**Setup flow:**
1. User creates account in MorningBrief
2. User starts conversation with the MorningBrief Telegram bot
3. Bot sends a verification code (or user provides their chat ID)
4. Link is established — digests are sent to this chat

**Message format:**

```
☀️ Morning Brief — Programming
📅 February 12, 2026

━━━━━━━━━━━━━━━━━━

📺 Fireship — "React 21 just dropped"
React 21 introduces server components by default, removes
useEffect in favor of a new reactive primitive, and cuts
bundle size by 40%. Worth watching if you use React daily.
🔗 https://youtu.be/xxxxx

━━━━━━━━━━━━━━━━━━

📺 ThePrimeagen — "I mass quit jobs again"
Prime discusses burnout in tech and why switching contexts
between streaming, content creation, and engineering led him
to simplify. Key takeaway: protect your deep work blocks.
🔗 https://youtu.be/yyyyy

━━━━━━━━━━━━━━━━━━

📰 bytes.dev — "The State of JS 2025 Results"
TypeScript usage hits 92%, Vite dominates bundlers, and Bun
overtakes Node in new project starts for the first time.
🔗 https://bytes.dev/issue/xxxxx

━━━━━━━━━━━━━━━━━━
3 items · Delivered at 07:00 CET
```

**Edge cases:**

| Case | Handling |
|:---|:---|
| Message exceeds 4096 chars | Split into multiple messages with "Part 1/3" headers |
| User blocks the bot | Detect via API error. Mark delivery as failed, retry later |
| Telegram API down | Queue message, retry with backoff |
| User hasn't linked Telegram | Skip delivery, log warning. Show pending digests when they link |
| Multiple topics at same time | Send one message per topic, with a small delay between them |

### 7.2 Email (Phase 2)

- Service: TBD (Resend, SendGrid, or self-hosted SMTP)
- HTML email template with the same digest structure
- Unsubscribe link per topic

---

## 8. Scheduler Design

### 8.1 How It Works

The scheduler runs as a background process within the Node.js app:

1. On startup, load all active topics with their schedules
2. For each topic, calculate next execution time based on schedule + timezone
3. Use `node-cron` or a similar library to trigger jobs
4. When a topic's schedule changes, dynamically update the cron job

### 8.2 Job Execution Flow

```
Scheduler triggers "Programming" digest for user "Mykle"
│
├── 1. Get all active sources in topic "Programming"
├── 2. For each source, call plugin.fetchContent(source, lastDigestDate)
├── 3. Deduplicate against existing content_items in DB
├── 4. Persist new content_items
├── 5. If new items > 0:
│   ├── Create digest record (status: "summarizing")
│   ├── Call AI Summarizer for each new item
│   ├── Assemble digest text
│   ├── Update digest record (status: "pending_delivery")
│   ├── Send via delivery layer (Telegram/email)
│   └── Update digest record (status: "delivered")
└── 6. If new items == 0:
    └── Skip (or send "nothing new" if configured)
```

### 8.3 Edge Cases

| Case | Handling |
|:---|:---|
| Job takes too long (>5 min) | Timeout per source fetch (30s). Timeout per AI call (60s). Skip timed-out items |
| Server restarts mid-job | Digest status is "summarizing" — on startup, detect incomplete digests and retry |
| Two jobs for same topic overlap | Lock mechanism: don't start if previous run hasn't finished |
| Timezone changes (DST) | Use IANA timezone database. Libraries like `luxon` handle DST automatically |
| User deletes topic while job runs | Check topic still exists before delivery. If deleted, discard digest |

---

## 9. Authentication (MVP)

### 9.1 Simple Auth for Now

- Username + password (bcrypt hash)
- JWT tokens for API authentication
- No email verification in MVP
- No password recovery in MVP

### 9.2 Future: External Auth Service

Planned migration to an external auth provider (Auth0, Clerk, Supabase Auth, or similar)
to handle:

- OAuth providers (Google, GitHub)
- Email verification
- Password recovery
- Session management
- MFA

The API layer should use middleware that validates a token — swapping the JWT validation
for an external provider validation should be a single middleware change.

---

## 10. Project Structure

```
src/
├── config/
│   ├── env.ts                    # Zod-validated environment variables
│   └── database.ts               # Drizzle + SQLite setup
├── core/
│   ├── plugin-manager.ts         # Plugin registry and orchestration
│   ├── scheduler.ts              # Cron job management
│   ├── summarizer.ts             # AI summarization via MultiRouter AI
│   └── digest-builder.ts         # Assembles final digest from summaries
├── plugins/
│   ├── plugin.interface.ts       # SourcePlugin, ContentItem interfaces
│   └── youtube/
│       ├── youtube.plugin.ts     # SourcePlugin implementation
│       ├── youtube.rss.ts        # RSS feed fetching
│       └── youtube.transcript.ts # Transcript extraction
├── delivery/
│   ├── delivery.interface.ts     # DeliveryPlugin interface
│   └── telegram/
│       └── telegram.delivery.ts  # Telegram Bot API integration
├── auth/
│   ├── auth.middleware.ts        # JWT validation middleware
│   ├── auth.service.ts           # Login, register, token generation
│   └── password.ts               # bcrypt hashing utilities
├── db/
│   ├── schema.ts                 # Drizzle table definitions
│   └── migrations/               # Generated migration files
├── routes/
│   ├── auth.route.ts             # POST /auth/register, POST /auth/login
│   ├── topic.route.ts            # CRUD for topics
│   ├── source.route.ts           # CRUD for sources within topics
│   └── digest.route.ts           # GET digests, retry failed digests
├── types/
│   └── index.ts                  # Shared TypeScript types
├── utils/
│   ├── async-handler.ts          # Express async error wrapper
│   ├── errors.ts                 # Custom error classes
│   └── logger.ts                 # Pino logger setup
├── app.ts                        # Express app setup (middleware, routes)
└── main.ts                       # Server entry + scheduler startup
```

---

## 11. Tech Stack

| Category | Technology | Why |
|:---|:---|:---|
| Runtime | Node.js 20+ | Consistency with MultiRouter AI |
| Language | TypeScript 5.x (strict) | Type safety across the entire stack |
| Framework | Express 5 | Familiar, lightweight, proven |
| Database | SQLite (via better-sqlite3) | Zero infra, easy backup, migrate later |
| ORM | Drizzle ORM | Type-safe, lightweight, multi-DB support |
| AI Gateway | MultiRouter AI (self-hosted) | Leverage existing project + free tiers |
| Scheduler | node-cron | Simple, in-process cron scheduling |
| Telegram | grammy or node-telegram-bot-api | Telegram Bot API wrapper |
| Auth | bcrypt + jsonwebtoken | Simple JWT auth for MVP |
| Validation | Zod | Input validation + env validation |
| Logging | Pino | Fast, structured logging |
| RSS Parsing | fast-xml-parser or rss-parser | Parse YouTube RSS feeds |
| Transcripts | youtube-transcript | Extract YouTube subtitles |
| Security | Helmet, express-rate-limit, cors | Standard Express security |

---

## 12. Phased Roadmap

### Phase 1 — MVP: YouTube + Telegram

**Goal:** End-to-end flow working for a single source type and delivery channel.

- [ ] Project setup (Express, TypeScript, Drizzle, SQLite)
- [ ] Simple auth (register, login, JWT)
- [ ] Plugin system (interface + Plugin Manager)
- [ ] YouTube plugin (RSS fetch + transcript extraction)
- [ ] Topic CRUD (create, list, update, delete)
- [ ] Source CRUD (add YouTube channel to topic, validate, remove)
- [ ] AI Summarizer (integration with MultiRouter AI)
- [ ] Digest builder (assemble summaries into formatted text)
- [ ] Telegram delivery (bot setup, chat linking, message sending)
- [ ] Scheduler (configurable per topic, timezone-aware)
- [ ] API endpoints for all operations

### Phase 2 — Expand Sources

- [ ] Generic RSS plugin (blogs, websites with RSS feeds)
- [ ] Newsletter ingestion (forwarding-based or RSS bridge)
- [ ] Email delivery channel (Resend/SendGrid)
- [ ] Digest history API (list past digests)

### Phase 3 — Dashboard (Frontend)

- [ ] Web UI for managing sources and topics
- [ ] Digest viewer (read digests in browser)
- [ ] Search across digest history
- [ ] Topic analytics (most active sources, content volume)

### Phase 4 — Advanced Sources

- [ ] Gmail OAuth plugin (direct newsletter reading)
- [ ] Twitter/X or Bluesky plugin
- [ ] Reddit plugin
- [ ] Hacker News plugin

---

## 13. API Endpoints (Phase 1)

### Auth
```
POST   /api/auth/register        # Create account
POST   /api/auth/login            # Get JWT token
```

### Topics
```
GET    /api/topics                # List user's topics
POST   /api/topics                # Create topic
PATCH  /api/topics/:id            # Update topic (name, schedule)
DELETE /api/topics/:id            # Delete topic + unlink sources
```

### Sources
```
GET    /api/topics/:topicId/sources       # List sources in topic
POST   /api/topics/:topicId/sources       # Add source to topic
DELETE /api/topics/:topicId/sources/:id   # Remove source from topic
POST   /api/sources/validate              # Validate a source URL before adding
```

### Digests
```
GET    /api/digests                        # List user's digests (paginated)
GET    /api/digests/:id                    # Get digest detail with item summaries
POST   /api/digests/:id/retry              # Retry failed digest
```

### Delivery
```
POST   /api/delivery/telegram/link         # Link Telegram chat
DELETE /api/delivery/telegram/unlink       # Unlink Telegram
GET    /api/delivery/status                # Check delivery config status
```

### System
```
GET    /api/health                         # Server + scheduler status
```
