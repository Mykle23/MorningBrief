import { getPlugin } from "./src/plugins/plugin-registry.js";
import { logger } from "./src/utils/logger.js";

// Mock simple de Prisma para pruebas
const mockSource = {
  id: "test-source-id",
  pluginName: "youtube",
  externalId: "UCsBjURrPoezykLs9EqgamOA", // Fireship
  displayName: "Fireship",
  config: null,
  isActive: true,
  lastFetchedAt: null,
  consecutiveFailures: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
} as any;

async function testYouTubePlugin() {
  console.log("\n=== Testing YouTube Plugin (No Date Filter) ===\n");

  const plugin = getPlugin("youtube");

  if (!plugin) {
    console.error("❌ FAILED: YouTube plugin not found in registry");
    return;
  }

  console.log(`✓ Plugin loaded: ${plugin.name} (${plugin.displayName})\n`);

  // Test fetchContent sin filtro de fecha para ver todo
  console.log("✅ Testing fetchContent (all videos, no date filter)...");
  try {
    // Use una fecha muy antigua para obtener todos los videos
    const ancientDate = new Date("2020-01-01");
    const contentItems = await plugin.fetchContent(mockSource, ancientDate);

    console.log(`✓ Fetched ${contentItems.length} content items total\n`);

    if (contentItems.length === 0) {
      console.warn("⚠ WARNING: No content fetched");
      return;
    }

    displayContentSample(contentItems);

    // Check for transcript errors
    const transcriptErrors = contentItems.filter(
      (i) => i.metadata?.transcriptError
    );

    if (transcriptErrors.length > 0) {
      console.log("\n⚠ Transcript Errors:");
      transcriptErrors.forEach((item, idx) => {
        console.log(`  ${idx + 1}. ${item.title}`);
        console.log(`     Error: ${item.metadata.transcriptError}`);
      });
    }
  } catch (error) {
    console.error("❌ FAILED: fetchContent threw error:", error);
    process.exit(1);
  }

  console.log("\n=== ✅ All tests passed! ===\n");
}

function displayContentSample(items: any[]) {
  console.log("📋 All content items:");
  console.log("─".repeat(60));

  items.forEach((item, index) => {
    const hasTranscript = item.metadata?.hasTranscript ?? false;
    const transcriptLength = item.content?.length ?? 0;
    const hasError = !!item.metadata?.transcriptError;

    console.log(`\n${index + 1}. ${item.title}`);
    console.log(`   URL: ${item.url}`);
    console.log(`   Published: ${item.publishedAt.toISOString()}`);
    console.log(`   Has Transcript: ${hasTranscript ? "✓" : "✗"}${hasError ? " (ERROR)" : ""}`);
    console.log(`   Content Length: ${transcriptLength} characters`);

    if (transcriptLength > 0) {
      const preview = item.content.substring(0, 150);
      console.log(`   Preview: "${preview}${transcriptLength > 150 ? "..." : ""}"`);
    }

    if (hasError) {
      console.log(`   Error: ${item.metadata.transcriptError}`);
    }
  });

  const withTranscript = items.filter(i => i.metadata?.hasTranscript).length;
  const withErrors = items.filter(i => i.metadata?.transcriptError).length;

  console.log(`\n📊 Summary:`);
  console.log(`   Total items: ${items.length}`);
  console.log(`   With transcripts: ${withTranscript}/${items.length}`);
  console.log(`   With transcript errors: ${withErrors}/${items.length}`);
  console.log(`   Without transcripts (and no error): ${items.length - withTranscript - withErrors}/${items.length}`);
}

// Run tests
testYouTubePlugin()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n❌ Test suite failed:", error);
    process.exit(1);
  });
