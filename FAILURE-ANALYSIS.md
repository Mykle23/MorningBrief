# MorningBrief — Failure Point Analysis

> Deep analysis of every point where the system can break, degrade, or produce
> unexpected behavior. Organized by severity and component.

---

## Severity Legend

- 🔴 **CRITICAL** — System stops working or produces corrupt data
- 🟠 **HIGH** — Major feature degraded, user experience significantly affected
- 🟡 **MEDIUM** — Partial degradation, workaround exists
- 🟢 **LOW** — Minor inconvenience, cosmetic or edge-case only

---

## 1. YouTube Plugin Failures

### 🔴 YouTube RSS Feed Structure Changes

**What:** YouTube changes the XML structure of their RSS feeds without notice.
**Impact:** All YouTube content fetching breaks simultaneously for all users.
**Likelihood:** Low (RSS is a standard), but YouTube has deprecated features before.
**Mitigation:**
- Wrap RSS parsing in a try/catch that returns an empty array on failure
- Alert the admin (you) when YouTube fetch success rate drops below a threshold
- Have the YouTube Data API v3 as a fallback fetching strategy
- Pin the RSS parser version to avoid breaking changes from the library itself

### 🟠 Transcript Extraction Breaks

**What:** The `youtube-transcript` library relies on scraping YouTube's internal API.
YouTube changes their frontend or adds anti-scraping measures.
**Impact:** No transcripts = summaries degrade to title+description only.
**Likelihood:** Medium-High. This has happened before with similar libraries.
**Mitigation:**
- The system MUST work without transcripts (title+description fallback is not optional)
- Log transcript failures separately from fetch failures
- Consider maintaining a fork of the transcript library
- Future: Whisper API as paid fallback for critical content

### 🟠 YouTube Channel ID Resolution Fails

**What:** User provides `youtube.com/@Fireship` but resolving `@handle` to `channel_id`
requires either scraping the page or using the YouTube Data API.
**Impact:** User can't add channels by handle/URL, only by raw channel ID.
**Likelihood:** Medium. Handle resolution is not part of RSS.
**Mitigation:**
- Support multiple input formats: channel URL, channel ID, handle
- Cache resolved channel IDs so resolution only happens once
- If resolution fails, ask user to provide the channel ID directly (available in page source)
- YouTube Data API `search` endpoint can resolve handles (costs 100 quota units)

### 🟡 RSS Feed Returns Stale Data

**What:** YouTube RSS only returns the latest ~15 videos. If a channel publishes
more than 15 videos between two digest cycles, older ones are lost.
**Impact:** Missed content for very active channels.
**Likelihood:** Low for most channels (15 videos in a day/week is rare).
**Mitigation:**
- For daily digests this is practically never an issue
- For weekly digests on very active channels, consider more frequent fetching
  (fetch daily, digest weekly)
- Store fetched items immediately, don't wait for digest time

### 🟡 Video Published Date in Wrong Timezone

**What:** YouTube RSS uses UTC for `published` dates. If the scheduler runs at
7:00 AM CET, a video published at 23:00 UTC might be included in the wrong digest.
**Impact:** A video appears in today's digest instead of yesterday's, or vice versa.
**Likelihood:** Every day for users not in UTC timezone.
**Mitigation:**
- Always store and compare dates in UTC internally
- Use the `lastDigestDate` as the boundary, not calendar dates
- The digest covers "everything since the last successful digest" — timezone doesn't matter

---

## 2. AI Summarization Failures

### 🔴 MultiRouter AI Completely Down

**What:** The MultiRouter AI gateway is unreachable (server down, network issue).
**Impact:** No digests can be generated. Content is fetched but not summarized.
**Likelihood:** Medium (self-hosted, depends on your server uptime).
**Mitigation:**
- Digest record stays in "pending" status with all content items linked
- Scheduler retries pending digests on next tick
- After N retries, mark as "failed" and alert the user
- **Critical design rule:** content fetching and summarization must be decoupled.
  Always persist content items first, then summarize. Never lose fetched content
  because the AI was down.

### 🟠 AI Produces Garbage/Hallucinated Summary

**What:** The AI model hallucinates facts, produces irrelevant text, or returns
a truncated response.
**Impact:** User receives misleading information in their digest.
**Likelihood:** Low-Medium. Depends on model quality and prompt engineering.
**Mitigation:**
- Always include the original link so the user can verify
- Include the content source clearly (never hide what was summarized)
- Set `temperature` to low (0.1-0.3) for factual summarization
- For MVP: no automated quality check. User feedback loop in future phases
- Never present AI summaries as authoritative — frame as "summary, click for full content"

### 🟠 Token Limit Exceeded for Long Content

**What:** A 3-hour podcast transcript is 30,000+ tokens. Sending this to the AI
in a single request exceeds context window limits.
**Impact:** API error, no summary generated for that item.
**Likelihood:** High for long-form video content.
**Mitigation:**
- Implement hierarchical summarization:
  1. Split content into chunks of ~1500 tokens
  2. Summarize each chunk independently
  3. Concatenate chunk summaries
  4. Generate a final summary from the chunk summaries
- Set a hard maximum content length (e.g., first 10,000 tokens)
- Track token usage per digest for monitoring

### 🟠 All AI Provider Free Tiers Exhausted

**What:** All providers in MultiRouter AI have hit their daily/monthly limits.
Every request returns 429 Too Many Requests.
**Impact:** No summarization possible for the rest of the limit period.
**Likelihood:** Medium-High with many users generating digests simultaneously.
**Mitigation:**
- Queue-based processing: spread digest generation across the day, not all at once
- Stagger user digest times (don't let 100 users all get their digest at 7:00 AM)
- Monitor provider quota usage proactively
- In the worst case, deliver digest with just titles+links, no AI summaries
- "Graceful degradation": deliver something, even if it's not the full experience

### 🟡 Summary Language Mismatch

**What:** User wants summaries in Spanish but the content is in English. The AI
summarizes in English instead of Spanish.
**Impact:** Inconsistent digest language, poor UX.
**Likelihood:** Medium for multilingual users.
**Mitigation:**
- Include explicit language instruction in the system prompt:
  "Always respond in {user.preferredLanguage}"
- Test with multiple models to ensure compliance
- Store user's preferred language in preferences

---

## 3. Delivery Failures

### 🔴 Telegram Bot Token Revoked or Invalid

**What:** The bot token expires, is revoked, or was entered incorrectly.
**Impact:** ALL Telegram deliveries fail for ALL users.
**Likelihood:** Low (tokens don't expire unless manually revoked).
**Mitigation:**
- Validate bot token on server startup
- If validation fails, log a CRITICAL error and disable Telegram delivery
- Health endpoint should report Telegram bot status

### 🟠 User's Telegram Chat ID Becomes Invalid

**What:** User blocks the bot, deletes their Telegram account, or the chat
context changes.
**Impact:** Delivery fails for that specific user.
**Likelihood:** Medium.
**Mitigation:**
- Catch `403 Forbidden` errors from Telegram API
- After 3 consecutive delivery failures, mark the Telegram link as "inactive"
- Don't retry indefinitely — notify through other channels if available
- Store digest anyway (user can re-link and see missed digests in dashboard later)

### 🟠 Telegram Message Too Long

**What:** A digest with 20+ items exceeds Telegram's 4096 character limit.
**Impact:** Message fails to send, or gets truncated.
**Likelihood:** High for topics with many active sources.
**Mitigation:**
- Pre-calculate message length before sending
- Split into multiple messages with clear "Part 1/N" headers
- Add 1-second delay between multi-part messages (Telegram rate limit)
- Maximum items per message: calculate dynamically based on summary lengths

### 🟡 Telegram Rate Limiting

**What:** Sending too many messages too quickly (>30 msg/sec global, >1 msg/sec per chat).
**Impact:** Messages delayed or rejected with 429 status.
**Likelihood:** Medium with many users getting digests simultaneously.
**Mitigation:**
- Queue-based sending with configurable delay between messages
- Respect `retry_after` header from Telegram 429 responses
- Stagger delivery times across users (don't send all at exactly 07:00)

### 🟡 Telegram Markdown Parsing Errors

**What:** Special characters in content (*, _, `, [, etc.) break Telegram's
MarkdownV2 parsing.
**Impact:** Message fails to send or renders incorrectly.
**Likelihood:** High — content titles often contain special characters.
**Mitigation:**
- Escape ALL special characters in dynamic content before sending
- Use HTML parse mode instead of Markdown (more predictable escaping)
- Have a fallback to plain text if formatted message fails

---

## 4. Scheduler Failures

### 🔴 Scheduler Stops Running (Process Crash)

**What:** The Node.js process crashes and the scheduler stops. No digests are generated.
**Impact:** All users stop receiving digests until the server restarts.
**Likelihood:** Medium (unhandled errors, memory leaks, OOM).
**Mitigation:**
- Use a process manager (PM2, systemd) that auto-restarts on crash
- On startup, detect incomplete digests (status: "summarizing") and retry them
- On startup, detect missed schedules (last digest was 2 days ago for a daily topic)
  and trigger catch-up digests
- Keep the scheduler lightweight — offload heavy work to job functions

### 🟠 Scheduler Drift / Missed Execution

**What:** `node-cron` doesn't guarantee exact timing. Under heavy load, a job
scheduled for 07:00 might run at 07:03 or be skipped entirely.
**Impact:** Digest arrives late or is missed for that cycle.
**Likelihood:** Low under normal load, medium under heavy load.
**Mitigation:**
- Track `lastRunAt` for each topic's schedule
- On each scheduler tick, check for overdue jobs (not just scheduled ones)
- The scheduler should be "catch-up aware" — if it missed a run, execute immediately

### 🟠 Concurrent Job Execution for Same Topic

**What:** A slow-running job for "Programming" hasn't finished when the next
trigger fires.
**Impact:** Duplicate digests, duplicate content items, wasted AI calls.
**Likelihood:** Medium if sources are slow or AI is backed up.
**Mitigation:**
- Per-topic lock: check if a job is already running before starting a new one
- Use a `lastJobStartedAt` field and a reasonable timeout (e.g., 10 minutes)
- If lock is held for longer than timeout, assume the previous job crashed and proceed

### 🟡 Server Clock Drift

**What:** The server clock is wrong or drifts, causing schedules to fire at wrong times.
**Impact:** Digests delivered at wrong time of day.
**Likelihood:** Low on modern servers with NTP.
**Mitigation:**
- Ensure NTP is configured on the server
- Log all schedule executions with timestamps for debugging

---

## 5. Database Failures

### 🔴 SQLite Database Corruption

**What:** Power loss, disk failure, or concurrent write conflict corrupts the SQLite file.
**Impact:** Total data loss — all users, sources, content, digests gone.
**Likelihood:** Very low with WAL mode enabled, but not zero.
**Mitigation:**
- Enable WAL mode (`PRAGMA journal_mode=WAL`) for better concurrent access
- Daily automated backup of the SQLite file (simple `cp` to a backup location)
- Off-site backup (upload to cloud storage weekly)
- On startup, run `PRAGMA integrity_check` and alert if corruption detected

### 🟠 SQLite Write Lock Contention

**What:** Multiple digest jobs try to write to the DB simultaneously. SQLite allows
only one writer at a time.
**Impact:** Write operations queue up. Under heavy load, some writes may timeout.
**Likelihood:** Medium with many concurrent users.
**Mitigation:**
- WAL mode significantly reduces contention (readers don't block writers)
- Set `busy_timeout` to 5000ms (wait up to 5s for the lock)
- If scaling beyond ~50 concurrent writers, migrate to PostgreSQL
- Batch writes where possible (insert multiple content_items in one transaction)

### 🟡 Database Grows Too Large

**What:** With 100 channels × 15 videos × 365 days × N users = millions of rows
in content_items. Transcripts are large text blobs.
**Impact:** Slower queries, larger backup files, more disk usage.
**Likelihood:** High over time (months/years).
**Mitigation:**
- Implement data retention: auto-delete content_items older than X months
- Or: archive old content to a separate file/table
- Store transcripts in a separate table or compress them
- Monitor DB file size and alert when it exceeds thresholds
- Proper indexes on frequently queried columns

---

## 6. Authentication Failures

### 🟠 JWT Secret Leaked or Compromised

**What:** The JWT_SECRET env variable is exposed (logs, repo, etc.).
**Impact:** Anyone can forge valid tokens and access any user's data.
**Likelihood:** Low with proper practices.
**Mitigation:**
- Never log the JWT secret
- Rotate the secret (invalidates all existing tokens — users must re-login)
- Use a strong secret (minimum 32 characters, randomly generated)
- When migrating to external auth, this risk is transferred to the auth provider

### 🟡 No Password Recovery

**What:** User forgets their password. No recovery mechanism in MVP.
**Impact:** User is locked out permanently.
**Likelihood:** Medium over time.
**Mitigation:**
- Accept this limitation for MVP (you are the admin, you can reset manually)
- Document this as a known limitation
- Prioritize external auth service integration to get proper recovery

### 🟡 Brute Force Attacks

**What:** Attacker tries many password combinations against the login endpoint.
**Impact:** Account compromise if password is weak.
**Likelihood:** Low for a self-hosted personal tool, higher if exposed to internet.
**Mitigation:**
- Rate limiting on `/api/auth/login` (stricter than general API rate limit)
- Account lockout after N failed attempts (e.g., 5 attempts → 15 min lockout)
- Use bcrypt with sufficient rounds (12+) to make password checking slow

---

## 7. Network & Infrastructure Failures

### 🔴 Server Runs Out of Memory (OOM)

**What:** Processing many transcripts, AI responses, and digest builds simultaneously
exhausts available RAM.
**Impact:** Process killed by OS, all in-flight work lost.
**Likelihood:** Medium with many concurrent users and long transcripts.
**Mitigation:**
- Stream and process content sequentially, not all in parallel
- Set memory limits and monitor usage
- Limit concurrent digest jobs (e.g., max 3 simultaneous)
- Use streams for large content instead of loading everything into memory

### 🟠 External Service Outages

**What:** YouTube, Telegram API, or MultiRouter AI providers are down.
**Impact:** Partial or complete system degradation depending on which service.
**Likelihood:** Medium (every service has downtime).
**Mitigation:**
- Each external call has its own timeout and retry logic
- System must be resilient to partial failures:
  - YouTube down → skip fetch, use cached content
  - AI down → delay summarization, deliver later
  - Telegram down → queue messages, deliver when back
- Never let one failed source block the entire digest pipeline

### 🟡 DNS Resolution Failures

**What:** Transient DNS issues prevent connecting to YouTube RSS or other APIs.
**Impact:** Temporary inability to fetch content.
**Likelihood:** Low.
**Mitigation:**
- Retry with exponential backoff (standard for all HTTP calls)
- Use DNS caching if experiencing frequent issues

---

## 8. Data Integrity Failures

### 🔴 Content Deduplication Fails

**What:** The same video/article is stored multiple times due to race conditions
or different external ID formats.
**Impact:** User sees duplicate items in their digest. Wastes AI calls.
**Likelihood:** Medium with concurrent fetching.
**Mitigation:**
- UNIQUE constraint on `(sourceId, externalId)` in the database
- Upsert pattern: INSERT OR IGNORE when persisting content items
- Normalize external IDs before storing (e.g., always use `video_id`, never full URL)

### 🟠 Digest Covers Wrong Time Period

**What:** A failed digest from yesterday is retried today. The new content since
yesterday's failure is included, but content from between the failure and now is
double-counted or missed.
**Impact:** Duplicate or missing content in digests.
**Likelihood:** Medium when retrying failed digests.
**Mitigation:**
- Track `periodStart` and `periodEnd` explicitly on each digest
- When retrying, use the SAME period boundaries as the original attempt
- New content that arrived after the original period goes into the next regular digest
- Use `digest_items` join table as the source of truth for what's in each digest

### 🟡 Source Deleted While Content Exists

**What:** User deletes a source, but content_items referencing that source still exist.
**Impact:** Orphaned data, potential FK constraint errors.
**Likelihood:** High (normal user behavior).
**Mitigation:**
- Soft delete sources (set `isActive = false`) instead of hard delete
- Or: CASCADE delete content_items when source is deleted
- Decision depends on whether users want to see historical digests after removing a source

---

## 9. Scalability Failure Points

### 🟠 Shared Source Fetching Not Implemented

**What:** 50 users follow the same YouTube channel. The system fetches it 50 times.
**Impact:** Wasted bandwidth, potentially hitting rate limits.
**Likelihood:** High if the app grows.
**Mitigation (not MVP, but plan for it):**
- Separate "fetch" from "user digest" — fetch each unique source once globally
- Content items are shared; digests reference them per-user
- This requires a significant refactor of the data model (source ownership becomes global)
- For MVP: accept the duplication. With <10 users, it's fine

### 🟡 Scheduler Doesn't Scale Horizontally

**What:** The scheduler runs in-process. If you deploy two instances, digests run twice.
**Impact:** Duplicate digests.
**Likelihood:** Only if you scale horizontally (unlikely for MVP).
**Mitigation:**
- For MVP: single instance is fine
- Future: use a distributed job queue (BullMQ + Redis) or leader election
- Or: separate the scheduler into its own process/service

---

## 10. Summary: Top 10 Failure Points to Address First

| Priority | Failure | Component | Phase |
|:---:|:---|:---|:---:|
| 1 | MultiRouter AI down → no digests | Summarizer | 1 |
| 2 | Transcript library breaks | YouTube Plugin | 1 |
| 3 | Content deduplication fails | Data Layer | 1 |
| 4 | Telegram message too long | Delivery | 1 |
| 5 | Token limit exceeded for long content | Summarizer | 1 |
| 6 | Server crash → scheduler stops | Scheduler | 1 |
| 7 | SQLite corruption → data loss | Database | 1 |
| 8 | All AI free tiers exhausted | Summarizer | 1 |
| 9 | Telegram special chars break formatting | Delivery | 1 |
| 10 | Concurrent job execution → duplicate digests | Scheduler | 1 |

All 10 are Phase 1 concerns that must be handled in the initial implementation.
Each has a documented mitigation strategy in this file.
