import type { Express, Request, Response } from "express";
import QuizzesDao from "../Quizzes/dao";
import gradeQuiz, { canShowCorrect, scoreAttempt, solutionsFor } from "../Quizzes/grade";
import UserModel from "../Users/model";
import { canGradeQuizzes } from "../Quizzes/access";
import AttemptsDao from "./dao";

// grace for the network between the browser's timer and the server's
const TIME_LIMIT_GRACE_MS = 15000;

export default function QuizAttemptRoutes(app: Express) {
  const quizzesDao = QuizzesDao();
  const dao = AttemptsDao();

  const previewQuiz = async (req: Request, res: Response) => {
    const currentUser = req.session["currentUser"];
    if (!currentUser) {
      res.sendStatus(401);
      return;
    }
    if (!canGradeQuizzes(currentUser)) {
      res.sendStatus(403);
      return;
    }
    const quiz = await quizzesDao.findQuizById(req.params.quizId);
    if (!quiz) {
      res.status(404).json({ message: `Can't find ${req.params.quizId}` });
      return;
    }
    res.json({ ...gradeQuiz(quiz, req.body.answers), solutions: solutionsFor(quiz) });
  };

  // why a student can't take the quiz now, or null
  const refusal = async (quiz, userId, accessCode) => {
    const now = new Date();
    if (
      !quiz.published ||
      (quiz.availableDate && now < quiz.availableDate) ||
      (quiz.untilDate && now > quiz.untilDate)
    ) {
      return "This quiz is not available";
    }
    if (quiz.accessCode && accessCode !== quiz.accessCode) {
      return "Wrong access code";
    }
    const used = await dao.countAttempts(quiz._id, userId);
    if (used >= (quiz.multipleAttempts ? quiz.howManyAttempts : 1)) {
      return "No attempts left";
    }
    return null;
  };

  const studentFor = (req: Request, res: Response) => {
    const currentUser = req.session["currentUser"];
    if (!currentUser) {
      res.sendStatus(401);
      return null;
    }
    // graders preview instead of taking
    if (canGradeQuizzes(currentUser)) {
      res.sendStatus(403);
      return null;
    }
    return currentUser;
  };

  const startAttempt = async (req: Request, res: Response) => {
    const currentUser = studentFor(req, res);
    if (!currentUser) return;
    const quiz = await quizzesDao.findQuizById(req.params.quizId);
    if (!quiz || !quiz.published) {
      res.status(404).json({ message: `Can't find ${req.params.quizId}` });
      return;
    }
    const reason = await refusal(quiz, currentUser._id, req.body.accessCode);
    if (reason) {
      res.status(403).json({ message: reason });
      return;
    }
    req.session["quizStarts"] = {
      ...req.session["quizStarts"],
      [quiz._id]: Date.now(),
    };
    res.sendStatus(200);
  };

  const submitAttempt = async (req: Request, res: Response) => {
    const currentUser = studentFor(req, res);
    if (!currentUser) return;
    const quiz = await quizzesDao.findQuizById(req.params.quizId);
    if (!quiz || !quiz.published) {
      res.status(404).json({ message: `Can't find ${req.params.quizId}` });
      return;
    }
    const started = req.session["quizStarts"]?.[quiz._id];
    if (!started) {
      res.status(403).json({ message: "Start the quiz first" });
      return;
    }
    if (
      quiz.timeLimit > 0 &&
      Date.now() > started + quiz.timeLimit * 60000 + TIME_LIMIT_GRACE_MS
    ) {
      delete req.session["quizStarts"][quiz._id];
      res.status(403).json({ message: "The time limit has passed" });
      return;
    }
    // access code was checked at the start
    const reason = await refusal(quiz, currentUser._id, quiz.accessCode);
    if (reason) {
      res.status(403).json({ message: reason });
      return;
    }
    const used = await dao.countAttempts(quiz._id, currentUser._id);
    const graded = gradeQuiz(quiz, req.body.answers);
    delete req.session["quizStarts"][quiz._id];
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
    const quiz = await quizzesDao.findQuizById(quizId);
    if (!quiz) {
      res.status(404).json({ message: `Can't find ${quizId}` });
      return;
    }
    const count = await dao.countAttempts(quizId, currentUser._id);
    res.json({
      count,
      latest: await dao.findLatestAttempt(quizId, currentUser._id),
      solutions: canShowCorrect(quiz, count) ? solutionsFor(quiz) : null,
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

  // every student's latest attempt, for graders
  const findAttemptsForQuiz = async (req: Request, res: Response) => {
    const currentUser = req.session["currentUser"];
    if (!currentUser) {
      res.sendStatus(401);
      return;
    }
    if (!canGradeQuizzes(currentUser)) {
      res.sendStatus(403);
      return;
    }
    const quiz = await quizzesDao.findQuizById(req.params.quizId);
    if (!quiz) {
      res.status(404).json({ message: `Can't find ${req.params.quizId}` });
      return;
    }
    const attempts = await dao.findAttemptsForQuiz(quiz._id);
    const users = await UserModel.find(
      { _id: { $in: [...new Set(attempts.map((a) => a.user))] } },
      "username firstName lastName",
    );
    const students = users.map((user) => {
      const mine = attempts.filter((a) => a.user === user._id);
      return { user, count: mine.length, latest: mine[mine.length - 1] };
    });
    res.json({ students, solutions: solutionsFor(quiz) });
  };

  // a grader sets the points an answer earned, or clears it with null
  const setAnswerPoints = async (req: Request, res: Response) => {
    const currentUser = req.session["currentUser"];
    if (!currentUser) {
      res.sendStatus(401);
      return;
    }
    if (!canGradeQuizzes(currentUser)) {
      res.sendStatus(403);
      return;
    }
    const { quizId, attemptId, questionId } = req.params;
    const quiz = await quizzesDao.findQuizById(quizId);
    const attempt = await dao.findAttemptById(attemptId);
    const question = quiz?.questions.find((q) => q._id === questionId);
    const answer = attempt?.answers.find((a) => a.question === questionId);
    if (!quiz || !attempt || attempt.quiz !== quizId || !question || !answer) {
      res.status(404).json({ message: "Can't find that answer" });
      return;
    }
    const { points } = req.body;
    if (
      points !== null &&
      !(typeof points === "number" && points >= 0 && points <= question.points)
    ) {
      res
        .status(400)
        .json({ message: `Points must be from 0 to ${question.points}` });
      return;
    }
    answer.points = points ?? undefined;
    attempt.score = scoreAttempt(quiz, attempt.answers);
    await attempt.save();
    res.json(attempt);
  };

  app.post("/api/quizzes/:quizId/preview", previewQuiz);
  app.get("/api/quizzes/:quizId/attempts", findAttemptsForQuiz);
  app.put(
    "/api/quizzes/:quizId/attempts/:attemptId/answers/:questionId",
    setAnswerPoints,
  );
  app.post("/api/quizzes/:quizId/attempts/start", startAttempt);
  app.post("/api/quizzes/:quizId/attempts", submitAttempt);
  app.get("/api/quizzes/:quizId/attempts/current", findMyAttempts);
  app.get(
    "/api/courses/:courseId/quizzes/attempts/current",
    findMyLatestAttemptsForCourse,
  );
}
