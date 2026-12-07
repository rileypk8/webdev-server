import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    _id: String,
    quiz: { type: String, ref: "QuizModel" },
    user: { type: String, ref: "UserModel" },
    attempt: Number,
    startedAt: Date,
    // null while the attempt is in progress
    submittedAt: { type: Date, default: null },
    score: Number,
    // points is a grader's override of the points the answer earned
    answers: [
      { question: String, answer: String, correct: Boolean, points: Number },
    ],
  },
  { collection: "quizAttempts" },
);
schema.index({ quiz: 1, user: 1, attempt: 1 }, { unique: true });
export default schema;
