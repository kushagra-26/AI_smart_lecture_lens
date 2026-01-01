require("dotenv").config();
const mongoose = require("mongoose");
const { Worker } = require("bullmq");
const { processLectureMedia } = require("./services/aiService");
const Lecture = require("./models/Lecture");
const { connection } = require("./queues");

// ===========================================================
// 🔹 MongoDB connection (auto-switch for Docker/local)
// ===========================================================
let mongoUri =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/smartlecture";

if (mongoUri.includes("mongo:27017") && process.env.NODE_ENV !== "production") {
  mongoUri = mongoUri.replace("mongo:27017", "127.0.0.1:27017");
  console.log("🔄 Worker: Using localhost for MongoDB connection (local dev mode)");
}

// ===========================================================
// 🔹 Start AI Worker
// ===========================================================
async function startWorker() {
  try {
    console.log("🚀 Starting AI Worker...");
    console.log("📊 Configuration:");
    console.log(`   MongoDB: ${mongoUri.replace(/\/\/.*@/, "//***@")}`);
    console.log(
      `   Redis: ${process.env.REDIS_HOST || "127.0.0.1"}:${
        process.env.REDIS_PORT || 6379
      }`
    );

    // ✅ Connect to MongoDB
    await mongoose.connect(mongoUri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 10000,
    });
    console.log("✅ Worker: MongoDB connected");

    // ✅ Create BullMQ worker
    const worker = new Worker(
      "ai-jobs",
      async (job) => {
        const {
          lectureId,
          videoPath,
          audioPath,
          pptPath,
          youtubeUrl,
          userPrompt,
        } = job.data;

        console.log(`🎯 Worker: Processing lecture ${lectureId}`, {
          hasVideo: !!videoPath,
          hasAudio: !!audioPath,
          hasPpt: !!pptPath,
          hasYoutube: !!youtubeUrl,
          hasCustomPrompt: !!userPrompt,
        });

        try {
          // 🔹 Select input media
          const mediaPath = videoPath || audioPath || pptPath;
          if (!mediaPath && !youtubeUrl)
            throw new Error("No media file or YouTube URL provided");

          // 🔹 Update lecture to 'processing'
          await Lecture.updateOne(
            { _id: lectureId },
            { $set: { status: "processing", updatedAt: new Date() } }
          );

          // 🔹 Run main AI / cleaner pipeline
          const results = await processLectureMedia(
            mediaPath || youtubeUrl,
            lectureId,
            userPrompt || null
          );

          // ===========================================================
          // 🧠 Summary fallback (if Gemini fails)
          // ===========================================================
          const updateData = {
            status: "completed",
            updatedAt: new Date(),
            summary: {
              local: results.summary?.local || "",
              // ✅ Fallback to cleanText if Gemini summary is empty
              ai: results.summary?.ai || results.cleanText || "[AI summary not available]",
              merged: results.summary?.merged || results.cleanText || "",
            },
          };

          if (
            results.voiceText ||
            results.slidesData?.length > 0 ||
            results.cleanText
          ) {
            updateData.processingResults = {
              voiceText: results.voiceText || "",
              slidesData: results.slidesData || [],
              cleanText: results.cleanText || "",
            };
          }

          console.log(
            "🧠 Final summary saved (preview):",
            (updateData.summary.ai || "").substring(0, 150)
          );

          // 🔹 Save back to MongoDB
          await Lecture.updateOne({ _id: lectureId }, { $set: updateData });

          console.log(`✅ Lecture ${lectureId} processing completed`);
          return results;
        } catch (error) {
          console.error(`❌ Lecture ${lectureId} failed: ${error.message}`);
          await Lecture.updateOne(
            { _id: lectureId },
            {
              $set: {
                status: "error",
                error: error.message,
                updatedAt: new Date(),
              },
            }
          );
          throw error;
        }
      },
      {
        connection,
        concurrency: 1, // process one job at a time
        lockDuration: 300000, // 5 min
      }
    );

    // ===========================================================
    // 🔹 Worker Event Listeners
    // ===========================================================
    worker.on("completed", (job) => console.log(`✅ Job ${job.id} completed`));
    worker.on("failed", (job, err) =>
      console.error(`❌ Job ${job?.id} failed: ${err.message}`)
    );

    console.log("👷 AI Worker started and waiting for jobs...");
  } catch (err) {
    console.error("❌ Failed to start worker:", err);
    process.exit(1);
  }
}

// ===========================================================
// 🔹 Run the worker
// ===========================================================
startWorker();
