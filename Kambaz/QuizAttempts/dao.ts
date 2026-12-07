import { v4 as uuidv4 } from "uuid";
import model from "./model";
export default function QuizAttemptsDao() {
  function countAttempts(quizId, userId) {
    return model.countDocuments({ quiz: quizId, user: userId });
  }
  const submitted = { submittedAt: { $ne: null } };
  function findLatestAttempt(quizId, userId) {
    return model
      .findOne({ quiz: quizId, user: userId, ...submitted })
      .sort({ attempt: -1 });
  }
  function findOpenAttempt(quizId, userId) {
    return model.findOne({ quiz: quizId, user: userId, submittedAt: null });
  }
  async function findLatestAttemptsForQuizzes(quizIds, userId) {
    const attempts = await model
      .find({ quiz: { $in: quizIds }, user: userId, ...submitted })
      .sort({ attempt: 1 });
    const latest = new Map();
    for (const a of attempts) latest.set(a.quiz, a);
    return [...latest.values()];
  }
  function startAttempt(quizId, userId, attempt) {
    return model.create({
      _id: uuidv4(),
      quiz: quizId,
      user: userId,
      attempt,
      startedAt: new Date(),
      submittedAt: null,
      score: 0,
      answers: [],
    });
  }
  // finishes an open attempt; null if it was already finished
  function finishAttempt(attemptId, graded, submittedAt = new Date()) {
    return model.findOneAndUpdate(
      { _id: attemptId, submittedAt: null },
      { $set: { ...graded, submittedAt } },
      { new: true },
    );
  }
  // answers so far on an open attempt, kept for when the student comes back
  function saveAnswers(attemptId, answers) {
    return model.updateOne(
      { _id: attemptId, submittedAt: null },
      { $set: { answers } },
    );
  }
  function deleteAttemptsForQuizzes(quizIds) {
    return model.deleteMany({ quiz: { $in: quizIds } });
  }
  function findAttemptsForQuiz(quizId) {
    return model.find({ quiz: quizId, ...submitted }).sort({ attempt: 1 });
  }
  function findAttemptById(attemptId) {
    return model.findById(attemptId);
  }
  return {
    findAttemptsForQuiz,
    findAttemptById,
    countAttempts,
    findLatestAttempt,
    findOpenAttempt,
    findLatestAttemptsForQuizzes,
    startAttempt,
    finishAttempt,
    saveAnswers,
    deleteAttemptsForQuizzes,
  };
}
