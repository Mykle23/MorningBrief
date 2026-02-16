import { execSync } from "node:child_process";

function curlFetch(url: string, cookieFile: string, saveCookies: boolean = false): string {
  const cookieArgs = saveCookies
    ? `-c "${cookieFile}" -b "${cookieFile}"`
    : `-b "${cookieFile}"`;

  const cmd = `curl -s ${cookieArgs} -H "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36" -H "Accept-Language: en-US,en;q=0.9" "${url}"`;

  return execSync(cmd, { maxBuffer: 10 * 1024 * 1024 }).toString();
}

async function main() {
  const videoId = "Ukt2gVz25PQ";
  const cookieFile = "C:/Users/Mykha/AppData/Local/Temp/yt_cookies.txt";

  console.log("=== Final Transcript Test (curl-based) ===\n");

  // Step 1: Fetch YouTube page with cookies
  console.log("Step 1: Fetching YouTube page...");
  const html = curlFetch(`https://www.youtube.com/watch?v=${videoId}`, cookieFile, true);
  console.log(`  Page: ${html.length} chars`);

  // Step 2: Extract captionTracks
  const match = html.match(/"captionTracks":(\[.*?\])/);
  if (!match || !match[1]) {
    console.log("  ❌ No captionTracks found");
    process.exit(1);
  }

  const tracks = JSON.parse(match[1]);
  console.log(`  ✅ ${tracks.length} track(s) found`);

  const baseUrl = tracks[0].baseUrl.replace(/\\u0026/g, "&");
  console.log(`  Lang: ${tracks[0].languageCode}, Kind: ${tracks[0].kind || "manual"}`);

  // Step 3: Fetch caption XML with same cookies
  console.log("\nStep 2: Fetching captions with same cookies...");
  const xml = curlFetch(baseUrl, cookieFile);
  console.log(`  XML: ${xml.length} chars`);

  if (xml.length === 0) {
    console.log("  ❌ Empty response");
    
    // Debug: try with verbose curl
    console.log("\n  Debug: checking response headers...");
    try {
      const verboseCmd = `curl -s -v -b "${cookieFile}" -H "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" "${baseUrl}" 2>&1`;
      const verbose = execSync(verboseCmd, { maxBuffer: 5 * 1024 * 1024 }).toString();
      const headerLines = verbose.split("\n").filter(l => l.startsWith("<") || l.startsWith(">") || l.includes("Content-Length"));
      console.log(headerLines.join("\n"));
    } catch {
      // ignore
    }

    process.exit(1);
  }

  // Step 3: Parse XML
  console.log(`\nStep 3: Parsing...`);
  console.log(`  Preview: ${xml.substring(0, 300)}`);

  const segments = xml.match(/<text[^>]*>([\s\S]*?)<\/text>/g) || [];
  console.log(`  Segments: ${segments.length}`);

  if (segments.length > 0) {
    const texts = segments.map(seg => {
      const m = seg.match(/<text[^>]*>([\s\S]*?)<\/text>/);
      return m ? m[1] : "";
    });
    const fullText = texts.join(" ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"');

    console.log(`\n✅ SUCCESS! Transcript: ${fullText.length} chars`);
    console.log(`\nPreview:\n${fullText.substring(0, 500)}`);
  }
}

main().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
