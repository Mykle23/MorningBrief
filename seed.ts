import { prisma } from "./src/config/database.js";
import crypto from "crypto";

async function main() {
  console.log("Starting seed...");

  // Clean existing data
  await prisma.digestItem.deleteMany({});
  await prisma.digest.deleteMany({});
  await prisma.summary.deleteMany({});
  await prisma.contentItem.deleteMany({});
  await prisma.topicSource.deleteMany({});
  await prisma.userSource.deleteMany({});
  await prisma.source.deleteMany({});
  await prisma.topic.deleteMany({});
  await prisma.session.deleteMany({});
  await prisma.account.deleteMany({});
  await prisma.user.deleteMany({});

  // Create test user
  const userId = crypto.randomUUID();
  const testUser = await prisma.user.create({
    data: {
      id: userId,
      name: "Test User",
      email: "test@example.com",
      emailVerified: true,
      language: "en",
      summaryLength: "medium",
      userContext: "I'm a software engineer focused on TypeScript and cloud infrastructure.",
    },
  });

  console.log(`Created user: ${testUser.email} (${userId})`);

  // Create topics
  const topic1Id = crypto.randomUUID();
  const topic2Id = crypto.randomUUID();

  const programmingTopic = await prisma.topic.create({
    data: {
      id: topic1Id,
      userId: userId,
      name: "Programming",
      schedule: "0 7 * * *",
      timezone: "Europe/Madrid",
      aiInstructions: "Focus on practical code examples and breaking changes.",
      isActive: true,
    },
  });

  const aiTopic = await prisma.topic.create({
    data: {
      id: topic2Id,
      userId: userId,
      name: "AI",
      schedule: "0 9 * * 1",
      timezone: "Europe/Madrid",
      aiInstructions: "Focus on research papers, model releases, and practical applications.",
      isActive: true,
    },
  });

  console.log(`Created topics: Programming (${topic1Id}), AI (${topic2Id})`);

  // Create global YouTube sources
  const source1Id = crypto.randomUUID();
  const source2Id = crypto.randomUUID();
  const source3Id = crypto.randomUUID();

  const fireshipSource = await prisma.source.create({
    data: {
      id: source1Id,
      pluginName: "youtube",
      externalId: "UCsBjURrPoezykLs9EqgamOA",
      displayName: "Fireship",
      isActive: true,
    },
  });

  const primeagenSource = await prisma.source.create({
    data: {
      id: source2Id,
      pluginName: "youtube",
      externalId: "UCJQlg4dTmYK3Wz1Nk6xN",
      displayName: "ThePrimeagen",
      isActive: true,
    },
  });

  const theoSource = await prisma.source.create({
    data: {
      id: source3Id,
      pluginName: "youtube",
      externalId: "UCrg1R0gJ7D8C7z7Dh8w",
      displayName: "Theo - t3.gg",
      isActive: true,
    },
  });

  console.log(
    `Created sources: Fireship (${source1Id}), ThePrimeagen (${source2Id}), Theo (${source3Id})`,
  );

  // Create user subscriptions
  await prisma.userSource.createMany({
    data: [
      { id: crypto.randomUUID(), userId, sourceId: source1Id },
      { id: crypto.randomUUID(), userId, sourceId: source2Id },
      { id: crypto.randomUUID(), userId, sourceId: source3Id },
    ],
  });

  console.log("Subscribed user to all 3 sources");

  // Assign sources to topics
  await prisma.topicSource.createMany({
    data: [
      { topicId: topic1Id, sourceId: source1Id }, // Programming → Fireship
      { topicId: topic1Id, sourceId: source2Id }, // Programming → ThePrimeagen
      { topicId: topic2Id, sourceId: source1Id }, // AI → Fireship
      { topicId: topic2Id, sourceId: source3Id }, // AI → Theo
    ],
  });

  console.log("Assigned sources to topics:");
  console.log("  Programming → Fireship, ThePrimeagen");
  console.log("  AI → Fireship, Theo");

  console.log("\nSeed completed successfully!");
  console.log("\nCreated:");
  console.log("  1 user (test@example.com)");
  console.log("  2 topics (Programming, AI)");
  console.log("  3 global YouTube sources (Fireship, ThePrimeagen, Theo)");
  console.log("  User subscribed to all sources");
  console.log("  Sources assigned to topics");
}

main()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("Seed failed:", err);
    await prisma.$disconnect();
    process.exit(1);
  });
