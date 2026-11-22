import type { Express, Request, Response } from "express";
import CoursesDao from "./dao";
import EnrollmentsDao from "../Enrollments/dao";
export default function CourseRoutes(app: Express, db) {
  const dao = CoursesDao(db);
  const enrollmentsDao = EnrollmentsDao(db);
  const findAllCourses = (req: Request, res: Response) => {
    res.json(dao.findAllCourses());
  };
  const findCoursesForEnrolledUser = (req: Request, res: Response) => {
    let { userId } = req.params;
    if (userId === "current") {
      const currentUser = req.session["currentUser"];
      if (!currentUser) {
        res.sendStatus(401);
        return;
      }
      userId = currentUser._id;
    }
    res.json(dao.findCoursesForEnrolledUser(userId));
  };
  const createCourse = (req: Request, res: Response) => {
    const currentUser = req.session["currentUser"];
    if (!currentUser) {
      res.sendStatus(401);
      return;
    }
    const newCourse = dao.createCourse(req.body);
    enrollmentsDao.enrollUserInCourse(currentUser._id, newCourse._id);
    res.json(newCourse);
  };
  const deleteCourse = (req: Request, res: Response) => {
    const { courseId } = req.params;
    if (!dao.findAllCourses().some((course) => course._id === courseId)) {
      res.status(404).json({ message: `Can't find ${courseId}` });
      return;
    }
    dao.deleteCourse(courseId);
    res.sendStatus(200);
  };
  const updateCourse = (req: Request, res: Response) => {
    const { courseId } = req.params;
    if (!dao.findAllCourses().some((course) => course._id === courseId)) {
      res.status(404).json({ message: `Can't find ${courseId}` });
      return;
    }
    const status = dao.updateCourse(courseId, req.body);
    res.json(status);
  };
  app.get("/api/courses", findAllCourses);
  app.get("/api/users/:userId/courses", findCoursesForEnrolledUser);
  app.post("/api/users/current/courses", createCourse);
  app.delete("/api/courses/:courseId", deleteCourse);
  app.put("/api/courses/:courseId", updateCourse);
}
