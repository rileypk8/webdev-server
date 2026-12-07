import type { Express, Request, Response } from "express";
import CoursesDao from "./dao";
import EnrollmentsDao from "../Enrollments/dao";
import ModulesDao from "../Modules/dao";
import AssignmentsDao from "../Assignments/dao";
import QuizzesDao from "../Quizzes/dao";
import QuizAttemptsDao from "../QuizAttempts/dao";
export default function CourseRoutes(app: Express) {
  const dao = CoursesDao();
  const enrollmentsDao = EnrollmentsDao();
  const modulesDao = ModulesDao();
  const assignmentsDao = AssignmentsDao();
  const quizzesDao = QuizzesDao();
  const quizAttemptsDao = QuizAttemptsDao();
  const findAllCourses = async (req: Request, res: Response) => {
    res.json(await dao.findAllCourses());
  };
  const findCourseById = async (req: Request, res: Response) => {
    const course = await dao.findCourseById(req.params.courseId);
    if (!course) {
      res.status(404).json({ message: `Can't find ${req.params.courseId}` });
      return;
    }
    res.json(course);
  };
  const findCoursesForEnrolledUser = async (req: Request, res: Response) => {
    let { userId } = req.params;
    if (userId === "current") {
      const currentUser = req.session["currentUser"];
      if (!currentUser) {
        res.sendStatus(401);
        return;
      }
      userId = currentUser._id;
    }
    res.json(await enrollmentsDao.findCoursesForUser(userId));
  };
  const createCourse = async (req: Request, res: Response) => {
    const newCourse = await dao.createCourse(req.body);
    const currentUser = req.session["currentUser"];
    if (currentUser) {
      await enrollmentsDao.enrollUserInCourse(currentUser._id, newCourse._id);
    }
    res.json(newCourse);
  };
  const deleteCourse = async (req: Request, res: Response) => {
    const { courseId } = req.params;
    if (!(await dao.findCourseById(courseId))) {
      res.status(404).json({ message: `Can't find ${courseId}` });
      return;
    }
    await enrollmentsDao.unenrollAllUsersFromCourse(courseId);
    await modulesDao.deleteModulesForCourse(courseId);
    await assignmentsDao.deleteAssignmentsForCourse(courseId);
    const quizzes = await quizzesDao.findQuizzesForCourse(courseId);
    await quizAttemptsDao.deleteAttemptsForQuizzes(quizzes.map((q) => q._id));
    await quizzesDao.deleteQuizzesForCourse(courseId);
    await dao.deleteCourse(courseId);
    res.sendStatus(200);
  };
  const updateCourse = async (req: Request, res: Response) => {
    const { courseId } = req.params;
    if (!(await dao.findCourseById(courseId))) {
      res.status(404).json({ message: `Can't find ${courseId}` });
      return;
    }
    const { _id, ...courseUpdates } = req.body;
    void _id;
    await dao.updateCourse(courseId, courseUpdates);
    res.json(await dao.findCourseById(courseId));
  };
  const findUsersForCourse = async (req: Request, res: Response) => {
    res.json(await enrollmentsDao.findUsersForCourse(req.params.cid));
  };
  app.get("/api/courses", findAllCourses);
  app.get("/api/courses/:courseId", findCourseById);
  app.get("/api/users/:userId/courses", findCoursesForEnrolledUser);
  app.post("/api/courses", createCourse);
  app.delete("/api/courses/:courseId", deleteCourse);
  app.put("/api/courses/:courseId", updateCourse);
  app.get("/api/courses/:cid/users", findUsersForCourse);
}
