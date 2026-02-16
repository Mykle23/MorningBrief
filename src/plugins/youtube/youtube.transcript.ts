import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { logger } from "../../utils/logger.js";

const execFileAsync = promisify(execFile);

// ─── Extract Transcript from YouTube Video ───────────────────────

/**
 * Fetch transcript using yt-dlp, which reliably handles YouTube's
 * anti-bot protections for auto-generated subtitle extraction.
 *
 * Falls back gracefully to empty string if subtitles are unavailable.
 */
export async function fetchTranscript(videoId: string, lang: string = "en"): Promise<string> {
  logger.info({ videoId, lang }, "Fetching YouTube transcript");

  const tempFile = join(tmpdir(), `yt-sub-${randomUUID()}`);
  const outputTemplate = tempFile; // yt-dlp appends .LANG.FORMAT

  try {
    await execFileAsync("yt-dlp", [
      "--write-auto-sub",
      "--sub-lang", lang,
      "--skip-download",
      "--sub-format", "srv1",
      "--no-warnings",
      "--quiet",
      "-o", outputTemplate,
      `https://www.youtube.com/watch?v=${videoId}`,
    ], { timeout: 30_000 });

    // yt-dlp writes to <outputTemplate>.<lang>.srv1
    const subFile = `${tempFile}.${lang}.srv1`;

    const xml = await readFile(subFile, "utf-8");

    // Clean up temp file
    await unlink(subFile).catch(() => {});

    const transcript = parseCaptionXml(xml);

    logger.info(
      { videoId, transcriptLength: transcript.length, lang },
      "Transcript fetched successfully",
    );

    return transcript;
  } catch (error) {
    // Clean up any temp files on error
    await unlink(`${tempFile}.${lang}.srv1`).catch(() => {});

    const message = error instanceof Error ? error.message : String(error);

    // yt-dlp exits with error if no subtitles available — this is expected
    if (message.includes("no subtitles") || message.includes("Subtitles")) {
      logger.info({ videoId }, "No subtitles available for this video");
      return "";
    }

    logger.warn({ error: message, videoId }, "Failed to fetch transcript, will use fallback");
    return "";
  }
}

// ─── Parse Caption XML ──────────────────────────────────────────

/**
 * Parse YouTube srv1 caption XML into plain text.
 *
 * Format:
 *   <transcript>
 *     <text start="0.24" dur="4.079">There are three types...</text>
 *   </transcript>
 */
function parseCaptionXml(xml: string): string {
  const segments = xml.match(/<text[^>]*>([\s\S]*?)<\/text>/g) || [];

  const texts = segments.map((segment) => {
    const textMatch = segment.match(/<text[^>]*>([\s\S]*?)<\/text>/);
    if (!textMatch || !textMatch[1]) return "";
    return decodeHtmlEntities(textMatch[1]);
  });

  return texts.filter(Boolean).join(" ");
}

/**
 * Decode common HTML entities found in YouTube captions.
 */
function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

// ─── Clean Transcript for AI Processing ──────────────────────

export function cleanTranscript(transcript: string): string {
  if (!transcript) return "";

  // Remove extra whitespace
  let cleaned = transcript.replace(/\s+/g, " ");

  // Remove common artifacts from auto-generated captions
  cleaned = cleaned
    .replace(/\[Music\]/gi, "")
    .replace(/\[Applause\]/gi, "")
    .replace(/\[Laughter\]/gi, "")
    .replace(/\[inaudible\]/gi, "");

  return cleaned.trim();
}
