import type { Express, Request, Response } from "express";
import EnrollmentsDao from "./dao";
export default function EnrollmentRoutes(app: Express) {
  const dao = EnrollmentsDao();
  const resolveUserId = (req: Request, res: Response) => {
    let { userId } = req.params;
    if (userId === "current") {
      const currentUser = req.session["currentUser"];
      if (!currentUser) {
        res.sendStatus(401);
        return null;
      }
      userId = currentUser._id;
    }
    return userId;
  };
  const enrollUserInCourse = async (req: Request, res: Response) => {
    const userId = resolveUserId(req, res);
    if (!userId) return;
    await dao.enrollUserInCourse(userId, req.params.courseId);
    res.sendStatus(200);
  };
  const unenrollUserFromCourse = async (req: Request, res: Response) => {
    const userId = resolveUserId(req, res);
    if (!userId) return;
    await dao.unenrollUserFromCourse(userId, req.params.courseId);
    res.sendStatus(200);
  };
  app.post("/api/users/:userId/courses/:courseId", enrollUserInCourse);
  app.delete("/api/users/:userId/courses/:courseId", unenrollUserFromCourse);
}
