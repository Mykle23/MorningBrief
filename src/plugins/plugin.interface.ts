// ─── Source Plugin Interface ───────────────────────────

export interface SourcePlugin {
  readonly name: string; // "youtube", "rss", "gmail"
  readonly displayName: string; // "YouTube", "RSS Feed", "Gmail Newsletters"

  /**
   * Validate if input represents a valid source.
   * Used when user provides a channel ID or feed URL.
   */
  validateSource(input: string): Promise<SourceValidation>;

  /**
   * Fetch new content from this source since given date.
   * Returns normalized ContentItem[] for the pipeline.
   */
  fetchContent(source: Source, since: Date): Promise<ContentItem[]>;
}

// ─── Content Item Type ──────────────────────────────

export interface ContentItem {
  sourceId: string; // which source produced this
  externalId: string; // YouTube video ID, article URL, etc.
  title: string;
  url: string;
  author: string;
  publishedAt: Date;
  content: string; // transcript, article text, newsletter body - for AI summarization
  contentType: "video" | "article" | "newsletter" | "post";
  thumbnail: string | null; // YouTube thumbnail URL
  duration: number | null; // seconds, for videos
  metadata: Record<string, unknown>; // source-specific extra data
}

// ─── Source Validation Result ───────────────────────────────

export interface SourceValidation {
  isValid: boolean;
  name?: string; // resolved name (channel name, blog title, etc.)
  externalId?: string; // canonical ID (channel ID, feed URL)
  thumbnail?: string; // channel logo or image
  error?: string; // why it failed
}

// ─── Source Type (from Prisma) ───────────────────────────

export interface Source {
  id: string;
  pluginName: string;
  externalId: string;
  displayName: string;
  config: string | null;
  isActive: boolean;
  lastFetchedAt: Date | null;
  consecutiveFailures: number;
  createdAt: Date;
  updatedAt: Date;
}
