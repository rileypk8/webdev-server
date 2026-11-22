import type { Express, Request, Response } from "express";
import CoursesDao from "./dao";
export default function CourseRoutes(app: Express, db) {
  const dao = CoursesDao(db);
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
  app.get("/api/courses", findAllCourses);
  app.get("/api/users/:userId/courses", findCoursesForEnrolledUser);
}
