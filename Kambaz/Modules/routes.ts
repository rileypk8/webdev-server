import type { Express, Request, Response } from "express";
import ModulesDao from "./dao";
export default function ModuleRoutes(app: Express, db) {
  const dao = ModulesDao(db);
  const findModulesForCourse = (req: Request, res: Response) => {
    const { courseId } = req.params;
    res.json(dao.findModulesForCourse(courseId));
  };
  app.get("/api/courses/:courseId/modules", findModulesForCourse);
}
