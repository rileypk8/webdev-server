import { v4 as uuidv4 } from "uuid";
import model from "./model";
export default function QuizzesDao() {
  function findQuizzesForCourse(courseId) {
    return model.find({ course: courseId });
  }
  function findQuizById(quizId) {
    return model.findById(quizId);
  }
  function createQuiz(quiz) {
    return model.create({ ...quiz, _id: uuidv4() });
  }
  function updateQuiz(quizId, quizUpdates) {
    const { _id, course, ...updates } = quizUpdates;
    return model.updateOne(
      { _id: quizId },
      { $set: updates },
      { runValidators: true },
    );
  }
  function deleteQuiz(quizId) {
    return model.deleteOne({ _id: quizId });
  }
  function deleteQuizzesForCourse(courseId) {
    return model.deleteMany({ course: courseId });
  }
  return {
    findQuizzesForCourse,
    findQuizById,
    createQuiz,
    updateQuiz,
    deleteQuiz,
    deleteQuizzesForCourse,
  };
}
