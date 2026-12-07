import type { Express, Request, Response } from "express";
import QuizzesDao from "./dao";
import QuizAttemptsDao from "../QuizAttempts/dao";
import { canEditQuizzes, canGradeQuizzes, cleanQuiz, quizForUser } from "./access";
export default function QuizRoutes(app: Express) {
  const dao = QuizzesDao();
  const attemptsDao = QuizAttemptsDao();

  // 401 when signed out, 403 when not faculty
  const requireEditor = (req: Request, res: Response) => {
    const currentUser = req.session["currentUser"];
    if (!currentUser) {
      res.sendStatus(401);
      return false;
    }
    if (!canEditQuizzes(currentUser)) {
      res.sendStatus(403);
      return false;
    }
    return true;
  };

  const EMPTY_PUBLISH = "Add a question before publishing this quiz";
  // a published quiz needs a question; changes are what a PUT would set
  const publishesEmpty = (quiz, changes) => {
    const published = changes.published ?? quiz?.published ?? false;
    const questions = changes.questions ?? quiz?.questions ?? [];
    return published && questions.length === 0;
  };

  const findQuizzesForCourse = async (req: Request, res: Response) => {
    const currentUser = req.session["currentUser"];
    const quizzes = await dao.findQuizzesForCourse(req.params.courseId);
    res.json(
      canGradeQuizzes(currentUser)
        ? quizzes
        : quizzes.filter((q) => q.published).map((q) => quizForUser(q, currentUser)),
    );
  };
  const createQuizForCourse = async (req: Request, res: Response) => {
    if (!requireEditor(req, res)) return;
    if (publishesEmpty(null, req.body)) {
      res.status(400).json({ message: EMPTY_PUBLISH });
      return;
    }
    try {
      const created = await dao.createQuiz({
        ...cleanQuiz(req.body),
        course: req.params.courseId,
      });
      res.json(created);
    } catch (e) {
      res.status(400).json({ message: e.message });
    }
  };
  const findQuizById = async (req: Request, res: Response) => {
    const currentUser = req.session["currentUser"];
    const quiz = await dao.findQuizById(req.params.quizId);
    if (!quiz || (!quiz.published && !canGradeQuizzes(currentUser))) {
      res.status(404).json({ message: `Can't find ${req.params.quizId}` });
      return;
    }
    // a student sees the questions once they have started an attempt
    const attempted =
      !!currentUser &&
      (await attemptsDao.countAttempts(quiz._id, currentUser._id)) > 0;
    res.json(quizForUser(quiz, currentUser, attempted));
  };
  const updateQuiz = async (req: Request, res: Response) => {
    if (!requireEditor(req, res)) return;
    const { quizId } = req.params;
    const quiz = await dao.findQuizById(quizId);
    if (!quiz) {
      res.status(404).json({ message: `Can't find ${quizId}` });
      return;
    }
    if (publishesEmpty(quiz, req.body)) {
      res.status(400).json({ message: EMPTY_PUBLISH });
      return;
    }
    try {
      await dao.updateQuiz(quizId, cleanQuiz(req.body));
    } catch (e) {
      res.status(400).json({ message: e.message });
      return;
    }
    res.json(await dao.findQuizById(quizId));
  };
  const deleteQuiz = async (req: Request, res: Response) => {
    if (!requireEditor(req, res)) return;
    const { quizId } = req.params;
    if (!(await dao.findQuizById(quizId))) {
      res.status(404).json({ message: `Can't find ${quizId}` });
      return;
    }
    await attemptsDao.deleteAttemptsForQuizzes([quizId]);
    await dao.deleteQuiz(quizId);
    res.sendStatus(200);
  };
  app.get("/api/courses/:courseId/quizzes", findQuizzesForCourse);
  app.post("/api/courses/:courseId/quizzes", createQuizForCourse);
  app.get("/api/quizzes/:quizId", findQuizById);
  app.put("/api/quizzes/:quizId", updateQuiz);
  app.delete("/api/quizzes/:quizId", deleteQuiz);
}
