import { fetchTranscript, cleanTranscript } from "./src/plugins/youtube/youtube.transcript.js";

async function main() {
  const videoId = "Ukt2gVz25PQ"; // Fireship: 10 open source tools

  console.log("=== YouTube Transcript Test (yt-dlp) ===\n");
  console.log(`Video: https://www.youtube.com/watch?v=${videoId}\n`);

  const raw = await fetchTranscript(videoId);

  if (raw.length === 0) {
    console.log("❌ No transcript obtained");
    process.exit(1);
  }

  const cleaned = cleanTranscript(raw);

  console.log(`✅ Success!`);
  console.log(`   Raw length:     ${raw.length} chars`);
  console.log(`   Cleaned length: ${cleaned.length} chars`);
  console.log(`\n--- Preview (first 500 chars) ---\n`);
  console.log(cleaned.substring(0, 500));
  console.log(`\n--- End preview ---`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Test failed:", err);
    process.exit(1);
  });
