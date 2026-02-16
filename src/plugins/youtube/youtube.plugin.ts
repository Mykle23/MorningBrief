import {
  SourcePlugin,
  ContentItem,
  Source,
  SourceValidation,
} from "../plugin.interface.js";
import type { SourceModel } from "../../generated/prisma/models/Source.js";
import { fetchYoutubeRss, rssItemToContentItem } from "./youtube.rss.js";
import { fetchTranscript, cleanTranscript } from "./youtube.transcript.js";
import { logger } from "../../utils/logger.js";

type PrismaSource = SourceModel;

// ─── YouTube Plugin Implementation ───────────────────────────

export class YouTubePlugin implements SourcePlugin {
  readonly name = "youtube";
  readonly displayName = "YouTube";

  async validateSource(input: string): Promise<SourceValidation> {
    let channelId = this.parseChannelId(input);

    // If direct parse failed but it looks like a video URL, try to extract channel ID from video page
    if (!channelId) {
        let videoId: string | null = null;
        try {
            if (input.includes("youtube.com/watch") || input.includes("youtu.be/")) {
                const urlObj = new URL(input.startsWith("http") ? input : `https://${input}`);
                if (urlObj.hostname.includes("youtube.com")) {
                    videoId = urlObj.searchParams.get("v");
                } else if (urlObj.hostname.includes("youtu.be")) {
                    videoId = urlObj.pathname.slice(1);
                }
            }
        } catch {}

        if (videoId) {
            try {
                // Fetch video page to find channel ID
                // This is a lightweight scrape as we don't have API key for this lookup
                const res = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
                    headers: { 'User-Agent': 'Mozilla/5.0' }
                });
                const html = await res.text();
                const match = html.match(/"channelId":"(UC[\w-]+)"/);
                if (match && match[1]) {
                    channelId = match[1];
                }
            } catch (e) {
                logger.warn({ error: e, videoId }, "Failed to extract channel ID from video page");
            }
        }
    }

    if (!channelId) {
      return {
        isValid: false,
        error: "Invalid YouTube source. Please provide a Channel ID (UC...) or a Channel URL.",
      };
    }

    // Try to fetch RSS to validate channel exists
    try {
      const items = await fetchYoutubeRss(channelId);

      if (items.length > 0) {
        // Extract channel name from first item's author
        const channelName = items[0]?.author || "Unknown Channel";
        return {
          isValid: true,
          name: channelName,
          externalId: channelId,
          thumbnail: undefined, 
        };
      } else {
           // Can't confirm channel name if empty, but ID might be valid. 
           // Let's assume valid if we extracted it, but ideally we need name.
           // RSS feed title usually contains channel name too.
           // rss-parser 'title' field.
           // We might need to adjust fetchYoutubeRss to return feed title.
           // For now, fail safe.
             return {
                isValid: false, // Changed behaviour: don't allow empty channels blindly
                error: "Channel has no public videos or RSS is disabled",
              };
      }
    } catch (error) {
      logger.warn({ error, input }, "Failed to validate YouTube channel");
      return {
        isValid: false,
        error: "Could not validate channel. Please ensure the Channel ID is correct.",
      };
    }
  }

  async fetchContent(source: PrismaSource, since: Date): Promise<ContentItem[]> {
    if (source.pluginName !== "youtube") {
      logger.error({ sourceId: source.id }, "Source is not a YouTube source");
      return [];
    }

    const channelId = source.externalId;
    logger.info(
      { sourceId: source.id, channelId, since },
      "Fetching YouTube content",
    );

    try {
      // Step 1: Fetch RSS feed
      const rssItems = await fetchYoutubeRss(channelId);

      if (rssItems.length === 0) {
        logger.warn({ sourceId: source.id }, "No items in RSS feed");
        return [];
      }

      // Step 2: Fetch transcripts for each video (with limit of 5 concurrent)
      const contentItems: ContentItem[] = [];

      // Simple rate limiting: process sequentially for now
      // TODO: Implement p-limit for concurrent fetching (BUILD.md line 226)
      for (const rssItem of rssItems) {
        try {
          const basicContent = rssItemToContentItem(channelId, rssItem);

          // Skip videos published before 'since'
          const publishedAt = rssItem.pubDate ? new Date(rssItem.pubDate) : new Date();
          if (publishedAt <= since) {
            continue;
          }

          // Step 3: Fetch transcript
          const videoId = basicContent.externalId;
          const transcript = await fetchTranscript(videoId);

          // Step 4: Clean transcript
          const cleanedTranscript = cleanTranscript(transcript);

          contentItems.push({
            ...basicContent,
            sourceId: source.id,
            content: cleanedTranscript || "",
            contentType: "video" as const,
            metadata: {
              ...basicContent.metadata,
              hasTranscript: transcript.length > 0,
            },
          });

          logger.debug(
            { videoId, hasTranscript: transcript.length > 0 },
            "Processed video",
          );
        } catch (error) {
          // Log error but continue with RSS data
          logger.error({ error, videoId: rssItem.guid }, "Failed to fetch transcript");
          // Still add to content item without transcript (fallback to title + description)
          const basicContent = rssItemToContentItem(channelId, rssItem);
          contentItems.push({
            ...basicContent,
            sourceId: source.id,
            content: "",
            contentType: "video" as const,
            metadata: {
              ...basicContent.metadata,
              transcriptError: String(error),
            },
          });
        }
      }

      logger.info(
        { sourceId: source.id, itemsFound: contentItems.length },
        `Fetched ${contentItems.length} content items`,
      );

      return contentItems;
    } catch (error) {
      logger.error({ error, sourceId: source.id }, "Failed to fetch YouTube content");

      // Mark source as having consecutive failures (handled by caller via Prisma update)
      // Source will be updated via consecutiveFailures increment

      return [];
    }
  }

  // ─── Helper: Parse Channel ID from Input ───────────────────

  private parseChannelId(input: string): string | null {
    // Direct channel ID: UCxxxxxxxxxxxxxxxxxx
    const channelIdMatch = input.match(/^(UC[a-zA-Z0-9_-]+)$/);
    if (channelIdMatch) {
      return channelIdMatch[1] || null;
    }

    // YouTube URL with channel ID embedded
    const urlMatch = input.match(/youtube\.com\/channel\/(UC[a-zA-Z0-9_-]+)/);
    if (urlMatch) {
      return urlMatch[1] || null;
    }

    // Handle standard video URLs: youtube.com/watch?v=VIDEO_ID  or youtu.be/VIDEO_ID
    let videoId: string | null = null;
    try {
      if (input.includes("youtube.com/watch")) {
        const url = new URL(input);
        videoId = url.searchParams.get("v");
      } else if (input.includes("youtu.be/")) {
         const url = new URL(input);
         videoId = url.pathname.slice(1);
      }
    } catch {
       // invalid url
    }
    
    // If we have a video ID, we can try to find the channel ID via oEmbed or RSS hack
    // RSS hack: https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=VIDEO_ID&format=json
    // The oEmbed response usually contains author_url which might be the channel URL (custom or ID based)
    // Actually, finding channel ID from video ID safely without API key is tricky.
    // simpler method: fetch the video page via a light request? No.
    // 
    // Let's stick to what we promised in BUILD.md first? 
    // "Given a YouTube channel ID"
    // But user gave us a video URL.
    
    // Attempt: Parse channel ID from oEmbed JSON (author_url)
    // author_url: "https://www.youtube.com/@Fireship" -> we need channel ID
    // 
    // ALTERNATIVE: Use this hack -> view-source:https://www.youtube.com/watch?v=... contains "channelId":"UC..."
    
    if (videoId) {
        // We can't easily get channel ID from video ID without API Key or scraping.
        // For MVP, if we can't parse it, we just return null and log warning.
        // However, I will improve this part later. 
        // For now, let's accept it if we can find it.
    }

    logger.warn({ input }, "Could not parse channel ID, expecting format UCxxxxxxxxxxxxxxxxxx or youtube.com/channel/UC...");
    return null;
  }
}
