import type { Express, Request, Response } from "express";
import QuizzesDao from "../Quizzes/dao";
import gradeQuiz, { canShowCorrect, scoreAttempt, solutionsFor } from "../Quizzes/grade";
import UserModel from "../Users/model";
import { canGradeQuizzes, withoutAnswers } from "../Quizzes/access";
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

  const isOpen = (quiz, now = new Date()) =>
    quiz.published &&
    !(quiz.availableDate && now < quiz.availableDate) &&
    !(quiz.untilDate && now > quiz.untilDate);

  // when an attempt's time runs out, or null without a time limit
  const deadlineOf = (quiz, attempt) =>
    quiz.timeLimit > 0
      ? new Date(attempt.startedAt.getTime() + quiz.timeLimit * 60000)
      : null;

  // an open attempt past its time limit is finished as it stands
  const openAttemptFor = async (quiz, userId) => {
    const open = await dao.findOpenAttempt(quiz._id, userId);
    const deadline = open && deadlineOf(quiz, open);
    if (open && deadline && Date.now() > deadline.getTime() + TIME_LIMIT_GRACE_MS) {
      await dao.finishAttempt(open._id, gradeQuiz(quiz, {}), deadline);
      return null;
    }
    return open;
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

  // starts an attempt, or resumes the open one, and sends the questions
  const startAttempt = async (req: Request, res: Response) => {
    const currentUser = studentFor(req, res);
    if (!currentUser) return;
    const quiz = await quizzesDao.findQuizById(req.params.quizId);
    if (!quiz || !quiz.published) {
      res.status(404).json({ message: `Can't find ${req.params.quizId}` });
      return;
    }
    if (!isOpen(quiz)) {
      res.status(403).json({ message: "This quiz is not available" });
      return;
    }
    if (quiz.accessCode && req.body.accessCode !== quiz.accessCode) {
      res.status(403).json({ message: "Wrong access code" });
      return;
    }
    let attempt = await openAttemptFor(quiz, currentUser._id);
    if (!attempt) {
      const used = await dao.countAttempts(quiz._id, currentUser._id);
      if (used >= (quiz.multipleAttempts ? quiz.howManyAttempts : 1)) {
        res.status(403).json({ message: "No attempts left" });
        return;
      }
      try {
        attempt = await dao.startAttempt(quiz._id, currentUser._id, used + 1);
      } catch {
        // another start took this attempt number
        attempt = await dao.findOpenAttempt(quiz._id, currentUser._id);
        if (!attempt) {
          res.status(409).json({ message: "Try starting the quiz again" });
          return;
        }
      }
    }
    res.json({
      attempt: attempt._id,
      startedAt: attempt.startedAt,
      deadline: deadlineOf(quiz, attempt),
      quiz: withoutAnswers(quiz),
    });
  };

  const submitAttempt = async (req: Request, res: Response) => {
    const currentUser = studentFor(req, res);
    if (!currentUser) return;
    const quiz = await quizzesDao.findQuizById(req.params.quizId);
    if (!quiz || !quiz.published) {
      res.status(404).json({ message: `Can't find ${req.params.quizId}` });
      return;
    }
    const open = await dao.findOpenAttempt(quiz._id, currentUser._id);
    if (!open) {
      res.status(403).json({ message: "Start the quiz first" });
      return;
    }
    const deadline = deadlineOf(quiz, open);
    if (deadline && Date.now() > deadline.getTime() + TIME_LIMIT_GRACE_MS) {
      await dao.finishAttempt(open._id, gradeQuiz(quiz, {}), deadline);
      res.status(403).json({ message: "The time limit has passed" });
      return;
    }
    const finished = await dao.finishAttempt(
      open._id,
      gradeQuiz(quiz, req.body.answers),
    );
    if (!finished) {
      res.status(409).json({ message: "This attempt was already submitted" });
      return;
    }
    res.json(finished);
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
    // finishes an attempt whose time ran out
    await openAttemptFor(quiz, currentUser._id);
    const count = await dao.countAttempts(quizId, currentUser._id);
    const latest = await dao.findLatestAttempt(quizId, currentUser._id);
    const open = await dao.findOpenAttempt(quizId, currentUser._id);
    res.json({
      count,
      latest,
      inProgress: !!open,
      // only after the student has submitted an attempt
      solutions:
        latest && canShowCorrect(quiz, count - (open ? 1 : 0))
          ? solutionsFor(quiz)
          : null,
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
