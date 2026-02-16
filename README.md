# Morning-Brief

<div align="center">

# ?? MorningBrief

### Your Self-Hosted AI Content Digest

Aggregate YouTube channels, newsletters, and feeds into AI-powered daily summaries ? delivered via Telegram on your schedule.

![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue?logo=typescript&logoColor=white)
![Hono](https://img.shields.io/badge/Hono-4-E36002?logo=hono&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=nodedotjs&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-WAL-003B57?logo=sqlite&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-5-2D3748?logo=prisma&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

[Why MorningBrief?](#why-morningbrief) � [How It Works](#-how-it-works) � [Quick Start](#-quick-start) � [API Reference](#-api-reference) � [Roadmap](#-roadmap)

</div>

---

## Why MorningBrief?

You follow 100 YouTube channels, 50 newsletters, and dozens of Twitter accounts. Every day you fall further behind. You open YouTube and it's 23 unwatched videos. Your inbox has 47 newsletters you'll "read this weekend." You won't.

The problem isn't that you don't care ? it's that **consuming content is scattered across a dozen apps, each designed to keep you scrolling**, not informed.

MorningBrief fixes this:

- **Centralize Everything** ? YouTube channels, newsletters, RSS feeds, and more ? all funneled into one system. You configure it once and forget about it.
- **AI Summarizes For You** ? Every new video, article, and newsletter gets an AI-generated summary. A 45-minute video becomes a 30-second read. You decide what's worth your full attention.
- **Delivered Where You Already Are** ? Get your digest via Telegram every morning. No new app to check. No dashboard to remember. It comes to you.
- **Topics On Your Schedule** ? Group sources into topics like "Programming" or "Investments." Each topic has its own schedule: programming daily at 7 AM, investments weekly on Monday.
- **Self-Hosted, No Limits** ? Runs on your own server. No subscription fees, no artificial limits on channels or summaries, no one else reading your data.
- **Powered by MultiRouter AI** ? Uses [MultiRouter AI](https://github.com/Mykle23/MultiRouter-AI) as the summarization engine, stacking free tiers from Groq, Cerebras, Gemini, and OpenAI for zero-cost AI inference.

---

## ?? How It Works

MorningBrief uses a **two-job architecture** that separates content fetching from digest delivery:

```
JOB 1: Content Fetcher (every 4 hours, global)

  ????????????????????????
  ?   Trigger.dev Cron   ?
  ?   Every 4 hours      ?
  ????????????????????????
             ?
    ???????????????????
    ?        ?        ?
??????????????????????????????
?YouTube ??  RSS   ?? Gmail  ?   ... plugins
?Plugin  ??Plugin  ??Plugin  ?
??????????????????????????????
    ?         ?         ?
    ?????????????????????
              ?
  ????????????????????????
  ?   Content Store      ?
  ?   Deduplicate +      ?
  ?   persist globally   ?
  ????????????????????????


JOB 2: Digest Builder (per-topic schedule)

  ????????????????????????
  ?   Trigger.dev Cron   ?
  ?   Per-topic schedule ?
  ?   "Programming" 07:00?
  ?   "Investments" Mon  ?
  ????????????????????????
             ?
             ?
  ????????????????????????
  ?   Query new content  ?
  ?   since last digest  ?
  ????????????????????????
             ?
             ?
  ????????????????????????
  ?   AI Summarizer      ?
  ?   (openai SDK ?      ?
  ?    MultiRouter AI)   ?
  ?                      ?
  ?   Cache check first  ?
  ?   3-level prompts    ?
  ?   Auto-chunking      ?
  ????????????????????????
             ?
             ?
  ????????????????????????
  ?   Digest Builder     ?
  ?   Format + links     ?
  ?   Time saved metric  ?
  ????????????????????????
             ?
             ?
  ????????????????????????
  ?   Delivery Layer     ?
  ?   Telegram (Phase 1) ?
  ?   Email via Resend   ?
  ?   (Phase 2)          ?
  ????????????????????????
```

**Why two jobs?**
- Content is fetched **globally** (once per source, regardless of user count)
- YouTube's RSS feed only shows the latest 15 videos ? frequent fetching ensures nothing is missed
- If the AI is down during fetch, content is still saved. Summarization happens independently
- Summaries are **cached** ? same content + language + length = one AI call, reused by all users

<p align="right">(<a href="#?-morningbrief">back to top</a>)</p>

---

## ?? Core Concepts

### Topics

Topics are user-defined categories with independent schedules. Each topic groups related sources and produces its own digest.

```
User "Mykle"
??? Topic: "Programming" ? daily at 07:00 CET
?   ??? YouTube: Fireship
?   ??? YouTube: ThePrimeagen
?   ??? YouTube: Theo
??? Topic: "Investments" ? weekly, Monday at 09:00 CET
?   ??? YouTube: Graham Stephan
?   ??? Newsletter: Morning Brew (future)
??? Topic: "AI" ? every 2 days at 08:00 CET
    ??? YouTube: Two Minute Papers
    ??? YouTube: Yannic Kilcher
```

A source can belong to multiple topics. A channel about "AI programming" fits both "Programming" and "AI."

### Global Sources + Summary Caching

Sources are **shared entities**. The Fireship YouTube channel exists once in the database, regardless of how many users follow it. This means:

- Content is fetched **once** per source, not once per user
- Summaries are cached by `(contentItem, language, length, instructions)` ? if two users want the same summary, it's generated once
- Adding a popular channel has zero additional cost beyond the first user

### Plugin Architecture

Every content source is handled by a plugin that implements a common interface. This means adding a new source type (RSS, Gmail, Reddit) is isolated ? create a plugin file, register it, done. The core pipeline doesn't change.

**Phase 1:** YouTube plugin (RSS feeds + transcript extraction)
**Future:** RSS, Gmail newsletters, Twitter/X, Hacker News, Reddit, Bluesky

### AI Summarization (3-Level Prompts)

Summaries are personalized via three layers of instructions:

1. **Account level** ? Who you are: *"I'm a software engineer focused on TypeScript and cloud infrastructure."*
2. **Topic level** ? What matters here: *"Focus on practical code examples and breaking changes."*
3. **Content type** ? How to summarize: The system adjusts style based on whether it's a video, article, or newsletter.

This produces summaries that are relevant to **you**, not generic.

### Graceful Degradation

MorningBrief always delivers something, even when things go wrong:

| Failure | What happens |
|:---|:---|
| Video has no subtitles | Summary based on title + description. Flagged as "no transcript" |
| AI provider is down | Content saved, digest retried on next cycle via Trigger.dev |
| All AI free tiers exhausted | Digest sent with titles + links only (no summaries) |
| Telegram delivery fails | Digest saved in DB, retried automatically with backoff |
| A source goes offline | Other sources still processed. Failed source logged and skipped |

<p align="right">(<a href="#?-morningbrief">back to top</a>)</p>

---

## ?? Quick Start

> **Note:** MorningBrief is under active development. This section will be updated
> once the MVP is complete.

### Prerequisites

- [Node.js](https://nodejs.org/) v20 or higher
- [pnpm](https://pnpm.io/) (recommended) or npm
- A [MultiRouter AI](https://github.com/Mykle23/MultiRouter-AI) instance running (for AI summaries)
- A Telegram bot token (from [@BotFather](https://t.me/botfather))
- A [Trigger.dev](https://trigger.dev/) account (free tier, for job scheduling)

### 1. Clone the repository

```bash
git clone https://github.com/Mykle23/MorningBrief.git
cd MorningBrief
```

### 2. Install dependencies

```bash
pnpm install
```

### 3. Configure environment

```bash
cp .env.example .env
```

Edit `.env` with your configuration:

```env
# Server
PORT=3001
NODE_ENV=development
LOG_LEVEL=info

# Database
DATABASE_URL=file:./data/morningbrief.db

# AI Gateway (your MultiRouter AI instance)
MULTIROUTER_URL=http://localhost:3000
MULTIROUTER_API_KEY=

# Telegram Bot
TELEGRAM_BOT_TOKEN=your-bot-token-from-botfather

# Auth (better-auth)
BETTER_AUTH_SECRET=generate-a-random-32-char-string

# Trigger.dev
TRIGGER_SECRET_KEY=your-trigger-dev-secret-key
```

### 4. Setup database

```bash
npx prisma db push
pnpm db:seed    # Optional: load test data
```

### 5. Start the server

```bash
# Development (hot reload)
pnpm dev

# Production
pnpm start
```

### 6. Create your account and start adding content

```bash
# Register
curl -X POST http://localhost:3001/api/v1/auth/sign-up \
  -H "Content-Type: application/json" \
  -d '{"email": "you@example.com", "password": "your-secure-password", "name": "Mykle"}'

# Login (save the session cookie)
curl -X POST http://localhost:3001/api/v1/auth/sign-in \
  -H "Content-Type: application/json" \
  -c cookies.txt \
  -d '{"email": "you@example.com", "password": "your-secure-password"}'

# Create a topic
curl -X POST http://localhost:3001/api/v1/topics \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Programming",
    "schedule": "0 7 * * *",
    "timezone": "Europe/Madrid"
  }'

# Subscribe to a YouTube channel
curl -X POST http://localhost:3001/api/v1/sources/subscribe \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d '{ "pluginName": "youtube", "input": "UCsBjURrPoezykLs9EqgamOA" }'

# Assign source to topic
curl -X POST http://localhost:3001/api/v1/topics/TOPIC_ID/sources \
  -b cookies.txt \
  -H "Content-Type: application/json" \
  -d '{ "sourceId": "SOURCE_ID" }'
```

### 7. Link your Telegram

```bash
# Get deep link URL
curl http://localhost:3001/api/v1/delivery/telegram/link \
  -b cookies.txt
# ? { "url": "https://t.me/YourBotName?start=SIGNED_TOKEN" }
```

Click the URL ? Telegram opens, bot links your account automatically.

Done. You'll receive your first digest at the next scheduled time.

### Docker (Recommended for Production)

```bash
cp .env.example .env
# Edit .env with your configuration
docker compose up -d
```

<p align="right">(<a href="#?-morningbrief">back to top</a>)</p>

---

## ?? API Reference

All endpoints are versioned under `/api/v1/`.

### Auth (better-auth)

| Method | Endpoint | Description |
|:---|:---|:---|
| `POST` | `/api/v1/auth/sign-up` | Create a new account |
| `POST` | `/api/v1/auth/sign-in` | Authenticate (session cookie) |
| `POST` | `/api/v1/auth/sign-out` | Logout |
| `GET` | `/api/v1/auth/session` | Get current session |

### Topics

| Method | Endpoint | Description |
|:---|:---|:---|
| `GET` | `/api/v1/topics` | List all topics for the authenticated user |
| `POST` | `/api/v1/topics` | Create a topic (+ Trigger.dev schedule) |
| `PATCH` | `/api/v1/topics/:id` | Update topic (name, schedule, aiInstructions) |
| `DELETE` | `/api/v1/topics/:id` | Delete topic (+ Trigger.dev schedule) |

### Sources

| Method | Endpoint | Description |
|:---|:---|:---|
| `GET` | `/api/v1/sources` | List user's subscribed sources |
| `POST` | `/api/v1/sources/validate` | Validate a source URL/ID |
| `POST` | `/api/v1/sources/subscribe` | Subscribe to a source (find-or-create global) |
| `DELETE` | `/api/v1/sources/:id/unsubscribe` | Unsubscribe from a source |

### Topic Sources

| Method | Endpoint | Description |
|:---|:---|:---|
| `GET` | `/api/v1/topics/:topicId/sources` | List sources assigned to a topic |
| `POST` | `/api/v1/topics/:topicId/sources` | Assign a source to a topic |
| `DELETE` | `/api/v1/topics/:topicId/sources/:sourceId` | Remove a source from a topic |

### Digests

| Method | Endpoint | Description |
|:---|:---|:---|
| `GET` | `/api/v1/digests` | List digests (paginated) |
| `GET` | `/api/v1/digests/:id` | Get digest detail with item summaries |
| `POST` | `/api/v1/digests/:id/retry` | Retry a failed digest |
| `POST` | `/api/v1/digests/trigger/:topicId` | Manually trigger a digest |

### Delivery

| Method | Endpoint | Description |
|:---|:---|:---|
| `GET` | `/api/v1/delivery/telegram/link` | Get deep link URL for Telegram |
| `DELETE` | `/api/v1/delivery/telegram/unlink` | Unlink Telegram from your account |
| `GET` | `/api/v1/delivery/status` | Check delivery configuration status |

### System

| Method | Endpoint | Description |
|:---|:---|:---|
| `GET` | `/api/v1/health` | Server health + job status |

<p align="right">(<a href="#?-morningbrief">back to top</a>)</p>

---

## ?? Configuration

All settings are managed through environment variables.

### Server

| Variable | Default | Description |
|:---|:---|:---|
| `PORT` | `3001` | Server port |
| `NODE_ENV` | `development` | `development` or `production` |
| `LOG_LEVEL` | `info` | Pino log level: `debug`, `info`, `warn`, `error` |

### Database

| Variable | Required | Description |
|:---|:---:|:---|
| `DATABASE_URL` | Yes | Prisma database URL (`file:./data/morningbrief.db`) |

### AI Gateway

| Variable | Required | Description |
|:---|:---:|:---|
| `MULTIROUTER_URL` | Yes | URL of your MultiRouter AI instance |
| `MULTIROUTER_API_KEY` | No | Bearer token if your MultiRouter AI requires auth |

### Telegram

| Variable | Required | Description |
|:---|:---:|:---|
| `TELEGRAM_BOT_TOKEN` | Yes | Bot token from [@BotFather](https://t.me/botfather) |

### Auth

| Variable | Required | Description |
|:---|:---:|:---|
| `BETTER_AUTH_SECRET` | Yes | Secret for signing sessions (min 32 chars) |

### Job Scheduling

| Variable | Required | Description |
|:---|:---:|:---|
| `TRIGGER_SECRET_KEY` | Yes | Trigger.dev secret key for job scheduling |

<p align="right">(<a href="#?-morningbrief">back to top</a>)</p>

---

## ?? Tech Stack

| Category | Technology | Why |
|:---|:---|:---|
| **Runtime** | Node.js 20+ | Consistency with MultiRouter AI |
| **Language** | TypeScript 5.x (strict mode) | Type safety across the entire stack |
| **Framework** | Hono | Lightweight, TypeScript-native, built-in validation |
| **Database** | SQLite (WAL mode) | Zero infrastructure, easy backup, migrate to PostgreSQL later |
| **ORM** | Prisma | Familiar, excellent relations, auto-generated types |
| **AI Client** | openai SDK (baseURL ? MultiRouter AI) | Standard SDK, provider-agnostic, zero custom HTTP code |
| **Job Scheduling** | Trigger.dev | Cron, retries, concurrency, monitoring ? all built-in |
| **Telegram** | grammy | Modern Telegram Bot API framework |
| **Auth** | better-auth | Drop-in auth, Prisma adapter, OAuth-ready |
| **Validation** | Zod | Runtime input validation + env config |
| **Logging** | Pino + pino-http | Fast structured JSON logging |
| **RSS** | rss-parser | Parse YouTube RSS feeds in 3 lines |
| **Transcripts** | youtube-transcript | Extract YouTube subtitles |
| **Email (Phase 2)** | Resend + React Email | Transactional email with React templates |
| **Monitoring (Future)** | Sentry | Error tracking and alerting |
| **Uptime (Future)** | BetterStack | Uptime monitoring + centralized logs |

---

## ?? Roadmap

### Phase 1 ? MVP: YouTube + Telegram ? **Current**

The core pipeline: fetch YouTube content, summarize with AI, deliver via Telegram.

- [x] Project scaffold (Hono, TypeScript, Prisma, SQLite)
- [x] Auth via better-auth (register, login, sessions)
- [x] Database schema + seed data
- [x] YouTube plugin (rss-parser + youtube-transcript)
- [ ] Content fetcher job (Trigger.dev, every 4h)
- [ ] AI summarizer (openai SDK ? MultiRouter AI + summary caching)
- [ ] Digest builder job (Trigger.dev, per-topic cron)
- [ ] Telegram delivery (grammy bot + deep link flow)
- [ ] Full REST API (topics, sources, digests CRUD)
- [ ] Content cleaner job (weekly transcript truncation)
- [ ] Docker deployment
- [ ] Documentation

### Phase 2 ? More Sources, More Delivery

- [ ] Generic RSS plugin (any blog or website with an RSS feed)
- [ ] Newsletter ingestion (email forwarding to a dedicated address)
- [ ] Email delivery via Resend + React Email templates
- [ ] Digest history and search

### Phase 3 ? Web Dashboard

- [ ] React frontend for managing topics and sources
- [ ] Digest viewer (read digests in the browser)
- [ ] Topic analytics (content volume, most active sources)
- [ ] Search across all past digests

### Phase 4 ? Advanced Sources

- [ ] Gmail OAuth plugin (read newsletter subscriptions directly)
- [ ] Twitter/X or Bluesky plugin
- [ ] Reddit and Hacker News plugins
- [ ] Audio digest via TTS

<p align="right">(<a href="#?-morningbrief">back to top</a>)</p>

---

## ?? Project Structure

```
src/
??? config/
?   ??? env.ts                        # Zod-validated environment variables
?   ??? database.ts                   # Prisma client setup
?   ??? auth.ts                       # better-auth configuration
??? core/
?   ??? summarizer.ts                 # AI summarization via openai SDK
?   ??? digest-builder.ts             # Assembles final digest from summaries
?   ??? chunker.ts                    # Content chunking for long transcripts
?   ??? prompt-builder.ts             # 3-level prompt construction
??? jobs/
?   ??? content-fetcher.ts            # Trigger.dev task: fetch all sources
?   ??? digest-builder.job.ts         # Trigger.dev task: build + deliver digest
?   ??? content-cleaner.ts            # Trigger.dev task: cleanup old transcripts
??? plugins/
?   ??? plugin.interface.ts           # SourcePlugin + ContentItem interfaces
?   ??? youtube/
?       ??? youtube.plugin.ts         # SourcePlugin implementation
?       ??? youtube.rss.ts            # RSS feed fetching (rss-parser)
?       ??? youtube.transcript.ts     # Transcript extraction
??? delivery/
?   ??? delivery.interface.ts         # DeliveryPlugin interface
?   ??? formatters/
?   ?   ??? telegram.formatter.ts     # Telegram HTML formatting
?   ?   ??? message-splitter.ts       # Split long messages (4096 char limit)
?   ??? telegram/
?       ??? telegram.bot.ts           # grammy bot + commands
?       ??? telegram.delivery.ts      # DeliveryPlugin implementation
??? routes/
?   ??? topic.route.ts                # CRUD for topics
?   ??? source.route.ts               # Sources + subscriptions
?   ??? digest.route.ts               # Digests list, detail, retry, trigger
?   ??? delivery.route.ts             # Telegram deep link generation
?   ??? health.route.ts               # System health
??? prisma/
?   ??? schema.prisma                 # Database schema definition
??? utils/
?   ??? errors.ts                     # AppError class
?   ??? logger.ts                     # Pino logger setup
??? app.ts                            # Hono app setup (middleware, routes, auth)
??? main.ts                           # Server entry + Telegram bot startup
```

---

## ?? Related Projects

- **[MultiRouter AI](https://github.com/Mykle23/MultiRouter-AI)** ? The AI gateway that powers MorningBrief's summarization engine. Stack free tiers from multiple AI providers behind a single API.

---

## ?? License

Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for details.

---

<div align="center">

**[Back to Top](#?-morningbrief)**

</div>
