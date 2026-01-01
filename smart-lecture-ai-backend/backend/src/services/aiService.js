/**
 * AI Service for Lecture Processing
 *
 * Handles:
 * 1. Transcribing audio/video
 * 2. Extracting slides/frames
 * 3. Cleaning and merging text
 * 4. Summarizing using Gemini
 * 5. Generating quizzes and references
 */

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { spawnSync, spawn } = require("child_process");
const mongoose = require("mongoose");
const Lecture = require("../models/Lecture");
const { GoogleGenerativeAI } = require("@google/generative-ai");

// ------------------ Configuration ------------------
const PYTHON_VENV_PATH = process.env.PYTHON_PATH || "python";
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

/**
 * Pick Gemini model name.
 * - Uses GEMINI_MODEL from .env if provided
 * - Falls back to a safe default
 */
function pickGeminiModelName() {
  return process.env.GEMINI_MODEL || "gemini-1.5-flash";
}

const model = genAI.getGenerativeModel({ model: pickGeminiModelName() });

// ------------------ Logging Helpers ------------------
function log(...args) {
  console.log("[AI Service]", ...args);
}
function errLog(...args) {
  console.error("[AI ERROR]", ...args);
}
function emitStatusUpdate(lectureId, status, progress, extra = {}) {
  log(`WS Emit: ${lectureId} → ${status} (${progress || "no progress"})`);
}

// ------------------ MongoDB status update ------------------
const updateLectureStatus = async (
  lectureId,
  status,
  progress = null,
  extra = {}
) => {
  try {
    if (mongoose.connection.readyState !== 1) return;
    const updateData = { status, updatedAt: new Date(), ...extra };
    if (progress) updateData.progress = progress;
    await Lecture.updateOne({ _id: lectureId }, { $set: updateData });

    log(
      `📊 Lecture ${lectureId} updated → ${status}${
        progress ? ` (${progress})` : ""
      }`
    );
    emitStatusUpdate(lectureId, status, progress, extra);
  } catch (err) {
    errLog("updateLectureStatus failed:", err.message);
  }
};

// ------------------ Python Runner ------------------
const runPython = (script, args = []) => {
  try {
    const result = spawnSync(PYTHON_VENV_PATH, [script, ...args], {
      encoding: "utf8",
      cwd: path.resolve(__dirname, "../../"),
      timeout: 600000,
      maxBuffer: 30 * 1024 * 1024,
    });

    if (result.error) throw result.error;
    if (result.status !== 0) {
      errLog(`Python script failed [${script}]`, result.stderr?.toString());
      return "";
    }

    return result.stdout?.toString().trim() || "";
  } catch (err) {
    errLog("Python execution failed:", err.message);
    return "";
  }
};

// ------------------ Transcription ------------------
const transcribe = async (filePath, lectureId) => {
  await updateLectureStatus(
    lectureId,
    "transcribing",
    "Transcribing audio/video..."
  );
  log(`🧠 Transcribing: ${filePath}`);

  try {
    const output = runPython("src/ai_models/transcriber.py", [filePath]);
    if (!output) throw new Error("Transcription returned empty output");

    const json = JSON.parse(output);
    const text = json.text || "";
    const segments = json.segments || [];

    await Lecture.updateOne(
      { _id: lectureId },
      { $set: { transcript: segments, updatedAt: new Date() } }
    );

    log(
      `✅ Transcription done (${text.length} chars, ${segments.length} segments)`
    );
    return { text, segments };
  } catch (err) {
    errLog("Transcription failed:", err.message);
    throw new Error(`Transcription failed: ${err.message}`);
  }
};

// ------------------ Frame Extraction ------------------
const extract = async (filePath, lectureId) => {
  await updateLectureStatus(
    lectureId,
    "extracting",
    "Extracting slides/frames..."
  );
  log(`🖼 Extracting frames from: ${filePath}`);

  try {
    const output = runPython("src/ai_models/extractor.py", [filePath]);
    if (!output) return [];

    const slides = JSON.parse(output);
    log(`✅ Extracted ${slides.length} slides/frames`);

    await Lecture.updateOne(
      { _id: lectureId },
      { $set: { frames: slides, updatedAt: new Date() } }
    );

    return slides;
  } catch (err) {
    errLog("Extraction failed:", err.message);
    return [];
  }
};

// ------------------ Text Cleaning ------------------
const cleanAndMergeTexts = async (voiceText, slidesData, lectureId) => {
  await updateLectureStatus(
    lectureId,
    "cleaning",
    "Cleaning and merging text..."
  );
  log("🧹 Cleaning and merging texts using cleaner.py...");

  try {
    const tempDir = path.resolve(__dirname, "../../temp");
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    const slidesText = slidesData
      .map((slide) => slide.text || slide.content || "")
      .filter(Boolean)
      .join("\n\n");

    const slidesPath = path.join(tempDir, "slides.txt");
    const voicePath = path.join(tempDir, "voice.txt");
    const outputPath = path.join(tempDir, "merged_cleaned.txt");

    fs.writeFileSync(slidesPath, slidesText, "utf-8");
    fs.writeFileSync(voicePath, voiceText, "utf-8");

    runPython("src/ai_models/cleaner.py", [slidesPath, voicePath, outputPath]);

    let cleaned = fs.existsSync(outputPath)
      ? fs.readFileSync(outputPath, "utf-8").trim()
      : "";

    if (!cleaned || cleaned.length < 20) {
      log("⚠️ cleaner.py returned empty output, using fallback merge...");
      cleaned = `${slidesText}\n\n${voiceText}`;
    }

    log(`✅ Cleaned text length: ${cleaned.length} characters`);
    return cleaned;
  } catch (err) {
    errLog("Text merging/cleaning failed:", err.message);
    return voiceText || "";
  }
};

// ------------------ Summarization (Gemini) ------------------
async function summarizeText(text) {
  try {
    if (!text || text.length < 50) {
      console.log("[Gemini] Text too short, skipping summarization");
      return "Not enough content to summarize.";
    }

    console.log(`[Gemini] Starting summarization (~${text.length} chars)`);

    const prompt = `
      You are an academic summarizer AI.
      Summarize the following lecture clearly with sections:
      1. Overview
      2. Key Concepts
      3. Important Terms
      4. Conclusion

      Lecture Content:
      ${text}
    `;

    const result = await model.generateContent(prompt);
    const aiSummary = await result.response.text();

    console.log("[Gemini] Summary length:", aiSummary.length);
    return aiSummary.trim();
  } catch (error) {
    console.error("[Gemini ERROR]", error.message);
    return "";
  }
}

// ------------------ Python Quiz Generator ------------------
async function generateQuizPython(context) {
  return new Promise((resolve, reject) => {
    const scriptPath = path.join(__dirname, "../ai_models/quizgenerator.py");
    const py = spawn("python", [scriptPath, context]);

    let data = "";
    let error = "";

    py.stdout.on("data", (chunk) => (data += chunk.toString()));
    py.stderr.on("data", (chunk) => (error += chunk.toString()));

    py.on("close", (code) => {
      if (code !== 0) {
        console.error("❌ Quiz generator failed:", error || data);
        return reject(new Error(error || data || "Quiz generation failed"));
      }

      try {
        const parsed = JSON.parse(data.trim());
        resolve(parsed);
      } catch (err) {
        console.error("❌ Failed to parse quiz output:", data);
        reject(err);
      }
    });
  });
}

// ------------------ Main Lecture Pipeline ------------------
const processLectureMedia = async (mediaPath, lectureId) => {
  log(`🚀 Starting processing for lecture ${lectureId}`);

  try {
    const transcription = await transcribe(mediaPath, lectureId);
    const slidesData = await extract(mediaPath, lectureId);

    const cleanText = await cleanAndMergeTexts(
      transcription.text || "",
      slidesData,
      lectureId
    );

    // 🔹 Summarize
    await updateLectureStatus(
      lectureId,
      "summarizing",
      "Generating AI summary..."
    );
    const aiSummary = await summarizeText(cleanText);

    // 🔹 Generate quiz (Python fallback)
    await updateLectureStatus(
      lectureId,
      "quiz",
      "Generating quiz from summary..."
    );
    let quiz = { questions: [], answers: [] };
    try {
      quiz = await generateQuizPython(aiSummary || cleanText);
      console.log("🧩 Quiz generated:", quiz.questions?.length, "questions");
    } catch (err) {
      console.error("⚠️ Quiz generation failed, skipping:", err.message);
    }

    // 🔹 Save final results
    await Lecture.updateOne(
      { _id: lectureId },
      {
        $set: {
          summary: { ai: aiSummary || cleanText, merged: cleanText, local: "" },
          quiz: {
            questions: quiz.questions || [],
            answers: quiz.answers || [],
          },
          status: "completed",
          updatedAt: new Date(),
        },
      }
    );

    await updateLectureStatus(lectureId, "completed", "Processing completed!");
    log(`✅ Lecture ${lectureId} fully processed`);

    return {
      voiceText: transcription.text,
      slidesData,
      cleanText,
      summary: aiSummary,
    };
  } catch (err) {
    errLog(`❌ Processing failed for lecture ${lectureId}:`, err.message);
    await Lecture.updateOne(
      { _id: lectureId },
      { $set: { status: "error", error: err.message, updatedAt: new Date() } }
    );
    emitStatusUpdate(lectureId, "error", `Processing failed: ${err.message}`);
    throw err;
  }
};

// ------------------ Exports ------------------
module.exports = {
  processLectureMedia,
  updateLectureStatus,
  transcribe,
  extract,
  cleanAndMergeTexts,
  summarizeText,

  // ✅ Python-based quiz generator
  generateQuizPython,

  // ✅ Alias for compatibility (quizController expects this)
  generateQuiz: generateQuizPython,
};
