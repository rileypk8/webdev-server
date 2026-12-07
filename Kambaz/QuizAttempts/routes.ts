import type { Express, Request, Response } from "express";
import QuizzesDao from "../Quizzes/dao";
import gradeQuiz from "../Quizzes/grade";
import AttemptsDao from "./dao";
export default function QuizAttemptRoutes(app: Express) {
  const quizzesDao = QuizzesDao();
  const dao = AttemptsDao();

  const previewQuiz = async (req: Request, res: Response) => {
    const quiz = await quizzesDao.findQuizById(req.params.quizId);
    if (!quiz) {
      res.status(404).json({ message: `Can't find ${req.params.quizId}` });
      return;
    }
    res.json(gradeQuiz(quiz, req.body.answers));
  };

  const submitAttempt = async (req: Request, res: Response) => {
    const currentUser = req.session["currentUser"];
    if (!currentUser) {
      res.sendStatus(401);
      return;
    }
    const quiz = await quizzesDao.findQuizById(req.params.quizId);
    if (!quiz) {
      res.status(404).json({ message: `Can't find ${req.params.quizId}` });
      return;
    }
    const now = new Date();
    if (
      !quiz.published ||
      (quiz.availableDate && now < quiz.availableDate) ||
      (quiz.untilDate && now > quiz.untilDate)
    ) {
      res.status(403).json({ message: "This quiz is not available" });
      return;
    }
    if (quiz.accessCode && req.body.accessCode !== quiz.accessCode) {
      res.status(403).json({ message: "Wrong access code" });
      return;
    }
    const used = await dao.countAttempts(quiz._id, currentUser._id);
    const allowed = quiz.multipleAttempts ? quiz.howManyAttempts : 1;
    if (used >= allowed) {
      res.status(403).json({ message: "No attempts left" });
      return;
    }
    const graded = gradeQuiz(quiz, req.body.answers);
    res.json(
      await dao.createAttempt({
        ...graded,
        quiz: quiz._id,
        user: currentUser._id,
        attempt: used + 1,
      }),
    );
  };

  const findMyAttempts = async (req: Request, res: Response) => {
    const currentUser = req.session["currentUser"];
    if (!currentUser) {
      res.sendStatus(401);
      return;
    }
    const { quizId } = req.params;
    res.json({
      count: await dao.countAttempts(quizId, currentUser._id),
      latest: await dao.findLatestAttempt(quizId, currentUser._id),
    });
  };

  const findMyLatestAttemptsForCourse = async (req: Request, res: Response) => {
    const currentUser = req.session["currentUser"];
    if (!currentUser) {
      res.sendStatus(401);
      return;
    }
    const quizzes = await quizzesDao.findQuizzesForCourse(req.params.courseId);
    res.json(
      await dao.findLatestAttemptsForQuizzes(
        quizzes.map((q) => q._id),
        currentUser._id,
      ),
    );
  };

  app.post("/api/quizzes/:quizId/preview", previewQuiz);
  app.post("/api/quizzes/:quizId/attempts", submitAttempt);
  app.get("/api/quizzes/:quizId/attempts/current", findMyAttempts);
  app.get(
    "/api/courses/:courseId/quizzes/attempts/current",
    findMyLatestAttemptsForCourse,
  );
}
