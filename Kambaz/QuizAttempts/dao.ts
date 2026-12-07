import { v4 as uuidv4 } from "uuid";
import model from "./model";
export default function QuizAttemptsDao() {
  function countAttempts(quizId, userId) {
    return model.countDocuments({ quiz: quizId, user: userId });
  }
  function findLatestAttempt(quizId, userId) {
    return model.findOne({ quiz: quizId, user: userId }).sort({ attempt: -1 });
  }
  async function findLatestAttemptsForQuizzes(quizIds, userId) {
    const attempts = await model
      .find({ quiz: { $in: quizIds }, user: userId })
      .sort({ attempt: 1 });
    const latest = new Map();
    for (const a of attempts) latest.set(a.quiz, a);
    return [...latest.values()];
  }
  function createAttempt(attempt) {
    return model.create({ ...attempt, _id: uuidv4(), submittedAt: new Date() });
  }
  function deleteAttemptsForQuizzes(quizIds) {
    return model.deleteMany({ quiz: { $in: quizIds } });
  }
  function findAttemptsForQuiz(quizId) {
    return model.find({ quiz: quizId }).sort({ attempt: 1 });
  }
  function findAttemptById(attemptId) {
    return model.findById(attemptId);
  }
  return {
    findAttemptsForQuiz,
    findAttemptById,
    countAttempts,
    findLatestAttempt,
    findLatestAttemptsForQuizzes,
    createAttempt,
    deleteAttemptsForQuizzes,
  };
}
