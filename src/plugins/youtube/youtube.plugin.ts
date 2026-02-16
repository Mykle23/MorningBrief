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
    const channelId = this.parseChannelId(input);

    if (!channelId) {
      return {
        isValid: false,
        error: "Invalid YouTube channel ID or URL. Expected format: UCxxxxxxxxxxxxxxxxxx",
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
        };
      }

      return {
        isValid: false,
        error: "Channel not found or has no videos",
      };
    } catch (error) {
      logger.warn({ error, input }, "Failed to validate YouTube channel");
      return {
        isValid: false,
        error: "Could not validate channel. Please check channel ID.",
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

    // YouTube handle (@Fireship) - not supported in MVP per BUILD.md line 400
    // Channel URL (youtube.com/@Fireship) - not supported in MVP

    logger.warn({ input }, "Could not parse channel ID, expecting format UCxxxxxxxxxxxxxxxxxx");
    return null;
  }
}
