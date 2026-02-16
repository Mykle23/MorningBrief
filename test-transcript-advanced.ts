import { YoutubeTranscript } from "youtube-transcript";

async function investigateTranscript(videoId: string) {
  console.log(`\n--- Investigating Video: ${videoId} ---`);
  
  // Intento 1: Por defecto
  try {
    console.log("Attempt 1: Default fetch...");
    const t1 = await YoutubeTranscript.fetchTranscript(videoId);
    console.log(`✓ Success! Length: ${t1.length}`);
  } catch (e) {
    console.log(`✗ Default failed: ${(e as Error).message}`);
  }

  // Intento 2: Forzar Inglés
  try {
    console.log("Attempt 2: Fetching with { lang: 'en' }...");
    const t2 = await YoutubeTranscript.fetchTranscript(videoId, { lang: 'en' });
    console.log(`✓ Success! Length: ${t2.length}`);
  } catch (e) {
    console.log(`✗ English failed: ${(e as Error).message}`);
  }

  // Intento 3: Forzar Español (por si acaso)
  try {
    console.log("Attempt 3: Fetching with { lang: 'es' }...");
    const t3 = await YoutubeTranscript.fetchTranscript(videoId, { lang: 'es' });
    console.log(`✓ Success! Length: ${t3.length}`);
  } catch (e) {
    console.log(`✗ Spanish failed: ${(e as Error).message}`);
  }
}

// Probamos con el video de Fireship que mencionas
investigateTranscript("Ukt2gVz25PQ")
  .then(() => process.exit(0));
