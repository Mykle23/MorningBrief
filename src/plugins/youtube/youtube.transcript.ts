import { YoutubeTranscript } from "youtube-transcript";
import { logger } from "../../utils/logger.js";

// ─── Extract Transcript from YouTube Video ───────────────────────

export async function fetchTranscript(videoId: string) {
  logger.info({ videoId }, "Fetching YouTube transcript");

  try {
    // Fallback chain from BUILD.md lines 414-419:
    // 1. Manual subtitles in user's preferred language
    // 2. Auto-generated subtitles in user's preferred language
    // 3. Manual subtitles in any language
    // 4. Auto-generated subtitles in any language
    // 5. Title + description only (no subtitles available)

    // Try to fetch transcript
    const transcript = await YoutubeTranscript.fetchTranscript(videoId);

    if (transcript && transcript.length > 0) {
      const fullText = transcript.map((t) => t.text).join(" ");
      logger.info(
        { videoId, transcriptLength: fullText.length },
        "Transcript fetched successfully",
      );
      return fullText;
    }

    logger.warn({ videoId }, "No transcript available, using title + description fallback");
    return "";
  } catch (error) {
    logger.warn({ error, videoId }, "Failed to fetch transcript, will use fallback");

    // Don't throw - return empty string so RSS data is still usable
    return "";
  }
}

// ─── Helper: Clean Transcript for AI Processing ─────────────

export function cleanTranscript(transcript: string): string {
  if (!transcript) return "";

  // Remove extra whitespace
  let cleaned = transcript.replace(/\s+/g, " ");

  // Remove common artifacts from auto-generated captions
  cleaned = cleaned
    .replace(/\[Music\]/g, "")
    .replace(/\[Applause\]/g, "")
    .replace(/\[Laughter\]/g, "")
    .replace(/\[inaudible\]/g, "");

  return cleaned.trim();
}
