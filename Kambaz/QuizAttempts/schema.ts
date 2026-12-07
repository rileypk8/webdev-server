import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    _id: String,
    quiz: { type: String, ref: "QuizModel" },
    user: { type: String, ref: "UserModel" },
    attempt: Number,
    submittedAt: Date,
    score: Number,
    answers: [{ question: String, answer: String, correct: Boolean }],
  },
  { collection: "quizAttempts" },
);
export default schema;
