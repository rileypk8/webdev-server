import type { Express, Request, Response } from "express";
import QuizzesDao from "./dao";
import QuizAttemptsDao from "../QuizAttempts/dao";
export default function QuizRoutes(app: Express) {
  const dao = QuizzesDao();
  const attemptsDao = QuizAttemptsDao();
  const findQuizzesForCourse = async (req: Request, res: Response) => {
    res.json(await dao.findQuizzesForCourse(req.params.courseId));
  };
  const createQuizForCourse = async (req: Request, res: Response) => {
    const created = await dao.createQuiz({
      ...req.body,
      course: req.params.courseId,
    });
    res.json(created);
  };
  const findQuizById = async (req: Request, res: Response) => {
    const quiz = await dao.findQuizById(req.params.quizId);
    if (!quiz) {
      res.status(404).json({ message: `Can't find ${req.params.quizId}` });
      return;
    }
    res.json(quiz);
  };
  const updateQuiz = async (req: Request, res: Response) => {
    const { quizId } = req.params;
    if (!(await dao.findQuizById(quizId))) {
      res.status(404).json({ message: `Can't find ${quizId}` });
      return;
    }
    await dao.updateQuiz(quizId, req.body);
    res.json(await dao.findQuizById(quizId));
  };
  const deleteQuiz = async (req: Request, res: Response) => {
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
