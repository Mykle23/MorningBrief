import Parser from "rss-parser";
import { logger } from "../../utils/logger.js";

export function getYoutubeRssUrl(channelId: string): string {
  return `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
}

export async function fetchYoutubeRss(channelId: string) {
  const url = getYoutubeRssUrl(channelId);
  logger.info({ channelId, url }, "Fetching YouTube RSS feed");

  try {
    const parser = new Parser();
    const feed = await parser.parseURL(url);
    logger.info(
      { itemCount: feed.items.length },
      `Fetched ${feed.items.length} items from ${channelId}`,
    );
    return feed.items;
  } catch (error) {
    logger.error({ error, channelId }, "Failed to fetch YouTube RSS feed");
    return [];
  }
}

export function extractVideoId(youtubeUrl: string): string {
  const patterns = [
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = youtubeUrl.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }

  throw new Error(`Could not extract video ID from URL: ${youtubeUrl}`);
}

export function rssItemToContentItem(channelId: string, item: any) {
  const videoId = extractVideoId(item.link);

  return {
    sourceId: "",
    externalId: videoId,
    title: item.title || "",
    url: item.link || "",
    author: item.author || "",
    publishedAt: item.pubDate ? new Date(item.pubDate) : new Date(),
    content: "",
    contentType: "video" as const,
    thumbnail: item.thumbnail || null,
    duration: null,
    metadata: {
      rssGuid: item.guid,
      rssPubDate: item.pubDate,
    },
  };
}
