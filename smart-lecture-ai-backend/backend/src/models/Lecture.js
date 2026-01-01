const mongoose = require('mongoose');

// 🎧 Transcript per line
const transcriptSchema = new mongoose.Schema(
  {
    start: { type: Number, required: true },
    end: { type: Number, required: true },
    text: { type: String, required: true },
  },
  { _id: false }
);

// 🖼️ Frame (optional, for future visual AI)
const frameSchema = new mongoose.Schema(
  {
    time: { type: Number },
    text: { type: String },
    imageUrl: { type: String },
  },
  { _id: false }
);

// 🧠 Summary versions
const summarySchema = new mongoose.Schema(
  {
    local: { type: String, default: '' },
    ai: { type: String, default: '' },
    merged: { type: String, default: '' },
  },
  { _id: false }
);

// 🧩 Quiz Schema
const quizSchema = new mongoose.Schema(
  {
    questions: [{ type: String }],
    answers: [{ type: String }],
  },
  { _id: false }
);

// 🎓 Lecture Schema
const lectureSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: '' },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    // ✅ Media sources
    youtubeUrl: { type: String },
    videoUrl: { type: String },
    audioUrl: { type: String },
    pptUrl: { type: String },

    // ✅ Processing state
    status: {
      type: String,
      enum: ['uploaded', 'queued', 'processing', 'completed', 'failed'],
      default: 'uploaded',
    },

    // ✅ AI-generated data
    transcript: [transcriptSchema],
    frames: [frameSchema],
    summary: { type: summarySchema, default: () => ({}) },

    // ✅ Quiz generated from lecture
    quiz: { type: quizSchema, default: () => ({}) },

    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Lecture', lectureSchema);
