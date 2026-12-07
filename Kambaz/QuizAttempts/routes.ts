import type { Express, Request, Response } from "express";
import QuizzesDao from "../Quizzes/dao";
import gradeQuiz, { canShowCorrect, scoreAttempt, solutionsFor } from "../Quizzes/grade";
import UserModel from "../Users/model";
import {
  NOT_ENROLLED,
  canGradeQuizzes,
  inCourse,
  withoutAnswers,
} from "../Quizzes/access";
import AttemptsDao from "./dao";

// grace for the network between the browser's timer and the server's
const TIME_LIMIT_GRACE_MS = 15000;

export default function QuizAttemptRoutes(app: Express) {
  const quizzesDao = QuizzesDao();
  const dao = AttemptsDao();

  // the signed in user, or null after a 401
  const signedIn = (req: Request, res: Response) => {
    const currentUser = req.session["currentUser"];
    if (!currentUser) res.sendStatus(401);
    return currentUser ?? null;
  };

  // faculty, admins and TAs, or null after a 403
  const graderFor = (req: Request, res: Response) => {
    const currentUser = signedIn(req, res);
    if (currentUser && !canGradeQuizzes(currentUser)) {
      res.sendStatus(403);
      return null;
    }
    return currentUser;
  };

  // students take quizzes; graders preview instead
  const studentFor = (req: Request, res: Response) => {
    const currentUser = signedIn(req, res);
    if (currentUser && canGradeQuizzes(currentUser)) {
      res.sendStatus(403);
      return null;
    }
    return currentUser;
  };

  // the quiz, if it's in one of the user's courses and they may see it
  const quizFor = async (req: Request, res: Response, user) => {
    const quiz = await quizzesDao.findQuizById(req.params.quizId);
    if (!quiz || (!quiz.published && !canGradeQuizzes(user))) {
      res.status(404).json({ message: `Can't find ${req.params.quizId}` });
      return null;
    }
    if (!(await inCourse(user, quiz.course))) {
      res.status(403).json({ message: NOT_ENROLLED });
      return null;
    }
    return quiz;
  };

  const previewQuiz = async (req: Request, res: Response) => {
    const currentUser = graderFor(req, res);
    if (!currentUser) return;
    const quiz = await quizFor(req, res, currentUser);
    if (!quiz) return;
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

  const expired = (quiz, attempt) => {
    const deadline = deadlineOf(quiz, attempt);
    return !!deadline && Date.now() > deadline.getTime() + TIME_LIMIT_GRACE_MS;
  };

  // the answers saved on an attempt, by question id
  const savedAnswers = (attempt): Record<string, string> =>
    Object.fromEntries(attempt.answers.map((a) => [a.question, a.answer]));

  // only answers to this quiz's questions, as text
  const answersFrom = (quiz, body): Record<string, string> => {
    const ids = new Set(quiz.questions.map((q) => q._id));
    const answers = body?.answers;
    if (!answers || typeof answers !== "object") return {};
    return Object.fromEntries(
      Object.entries(answers)
        .filter(([id, value]) => ids.has(id) && typeof value === "string")
        .map(([id, value]) => [id, (value as string).slice(0, 1000)]),
    );
  };

  // an attempt whose time ran out is submitted with its saved answers
  const finishExpired = (quiz, attempt) =>
    dao.finishAttempt(
      attempt._id,
      gradeQuiz(quiz, savedAnswers(attempt)),
      deadlineOf(quiz, attempt),
    );

  // the student's open attempt, unless its time ran out
  const openAttemptFor = async (quiz, userId) => {
    const open = await dao.findOpenAttempt(quiz._id, userId);
    if (open && expired(quiz, open)) {
      await finishExpired(quiz, open);
      return null;
    }
    return open;
  };

  // starts an attempt, or resumes the open one, and sends the questions
  const startAttempt = async (req: Request, res: Response) => {
    const currentUser = studentFor(req, res);
    if (!currentUser) return;
    const quiz = await quizFor(req, res, currentUser);
    if (!quiz) return;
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
      answers: savedAnswers(attempt),
      quiz: withoutAnswers(quiz),
    });
  };

  // keeps the answers so far, so a student who leaves can pick up again
  const saveAnswers = async (req: Request, res: Response) => {
    const currentUser = studentFor(req, res);
    if (!currentUser) return;
    const quiz = await quizFor(req, res, currentUser);
    if (!quiz) return;
    const open = await openAttemptFor(quiz, currentUser._id);
    if (!open) {
      res.status(403).json({ message: "This attempt is over" });
      return;
    }
    const answers = Object.entries(answersFrom(quiz, req.body)).map(
      ([question, answer]) => ({ question, answer }),
    );
    await dao.saveAnswers(open._id, answers);
    res.sendStatus(200);
  };

  const submitAttempt = async (req: Request, res: Response) => {
    const currentUser = studentFor(req, res);
    if (!currentUser) return;
    const quiz = await quizFor(req, res, currentUser);
    if (!quiz) return;
    const open = await dao.findOpenAttempt(quiz._id, currentUser._id);
    if (!open) {
      res.status(403).json({ message: "Start the quiz first" });
      return;
    }
    if (expired(quiz, open)) {
      await finishExpired(quiz, open);
      res.status(403).json({ message: "The time limit has passed" });
      return;
    }
    const finished = await dao.finishAttempt(
      open._id,
      gradeQuiz(quiz, answersFrom(quiz, req.body)),
    );
    if (!finished) {
      res.status(409).json({ message: "This attempt was already submitted" });
      return;
    }
    res.json(finished);
  };

  const findMyAttempts = async (req: Request, res: Response) => {
    const currentUser = signedIn(req, res);
    if (!currentUser) return;
    const quiz = await quizFor(req, res, currentUser);
    if (!quiz) return;
    // finishes an attempt whose time ran out
    const open = await openAttemptFor(quiz, currentUser._id);
    const count = await dao.countAttempts(quiz._id, currentUser._id);
    const latest = await dao.findLatestAttempt(quiz._id, currentUser._id);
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
    const currentUser = signedIn(req, res);
    if (!currentUser) return;
    if (!(await inCourse(currentUser, req.params.courseId))) {
      res.status(403).json({ message: NOT_ENROLLED });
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
    const currentUser = graderFor(req, res);
    if (!currentUser) return;
    const quiz = await quizFor(req, res, currentUser);
    if (!quiz) return;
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
    const currentUser = graderFor(req, res);
    if (!currentUser) return;
    const quiz = await quizFor(req, res, currentUser);
    if (!quiz) return;
    const { attemptId, questionId } = req.params;
    const attempt = await dao.findAttemptById(attemptId);
    const question = quiz.questions.find((q) => q._id === questionId);
    const answer = attempt?.answers.find((a) => a.question === questionId);
    if (!attempt?.submittedAt || attempt.quiz !== quiz._id || !question || !answer) {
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
  app.put("/api/quizzes/:quizId/attempts/current/answers", saveAnswers);
  app.post("/api/quizzes/:quizId/attempts", submitAttempt);
  app.get("/api/quizzes/:quizId/attempts/current", findMyAttempts);
  app.get(
    "/api/courses/:courseId/quizzes/attempts/current",
    findMyLatestAttemptsForCourse,
  );
}
