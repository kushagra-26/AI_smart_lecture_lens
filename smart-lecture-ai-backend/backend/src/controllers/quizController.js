const Lecture = require('../models/Lecture');
const aiService = require('../services/aiService');

/**
 * @desc Generate a quiz from a lecture transcript or uploaded text
 * @route POST /api/quizzes/generate
 * @access Private
 */
exports.generateQuiz = async (req, res) => {
  try {
    const { lectureId, text } = req.body;

    let context = text;
    if (!context && lectureId) {
      const lecture = await Lecture.findById(lectureId);
      if (!lecture)
        return res.status(404).json({ message: 'Lecture not found' });

      // ✅ Try multiple sources for context
      if (lecture.summary?.merged) {
        context = lecture.summary.merged;
      } else if (
        lecture.transcript &&
        Array.isArray(lecture.transcript) &&
        lecture.transcript.length > 0
      ) {
        context = lecture.transcript.map((s) => s.text || s).join(' ');
      } else if (lecture.summary?.ai) {
        context = lecture.summary.ai;
      } else {
        context = null;
      }
    }

    if (!context || context.trim().length < 50) {
      return res.status(400).json({
        message:
          'No sufficient text data available for quiz generation. Please ensure the lecture has been processed and contains transcript or summary data.',
      });
    }

    console.log('🧠 Generating quiz from context length:', context.length);

    // ✅ Use Python-based quiz generator
    let quiz;
    try {
      quiz = await aiService.generateQuizPython(context);
      console.log('✅ Quiz generated via Python:', quiz.questions?.length || 0, 'questions');
    } catch (pyErr) {
      console.error('⚠️ Python quiz generation failed, trying Gemini fallback:', pyErr.message);
      quiz = await aiService.generateQuiz(context, 5); // fallback if available
    }

    // ✅ Save quiz to MongoDB if lectureId provided
    if (lectureId) {
      await Lecture.updateOne(
        { _id: lectureId },
        {
          $set: {
            quiz: {
              questions: quiz.questions || [],
              answers: quiz.answers || [],
            },
            updatedAt: new Date(),
          },
        }
      );
    }

    res.json({ success: true, quiz });
  } catch (err) {
    console.error('Quiz generation error:', err);
    res
      .status(500)
      .json({ message: err.message || 'Failed to generate quiz' });
  }
};

/**
 * @desc Attempt a quiz (student answers submission)
 * @route POST /api/quizzes/attempt
 * @access Private
 */
exports.attemptQuiz = async (req, res) => {
  try {
    const { quizId, answers } = req.body;

    // TODO: Implement real scoring logic
    const score = answers ? answers.length : 0;

    res.json({
      success: true,
      message: 'Quiz submitted successfully',
      score,
    });
  } catch (err) {
    console.error('Quiz attempt error:', err);
    res.status(500).json({ message: 'Failed to attempt quiz' });
  }
};
