import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    _id: String,
    quiz: { type: String, ref: "QuizModel" },
    user: { type: String, ref: "UserModel" },
    attempt: Number,
    submittedAt: Date,
    score: Number,
    // points is a grader's override of the points the answer earned
    answers: [
      { question: String, answer: String, correct: Boolean, points: Number },
    ],
  },
  { collection: "quizAttempts" },
);
export default schema;
