import type { Express, Request, Response } from "express";
import ModulesDao from "./dao";
export default function ModuleRoutes(app: Express, db) {
  const dao = ModulesDao(db);
  const findModulesForCourse = (req: Request, res: Response) => {
    const { courseId } = req.params;
    res.json(dao.findModulesForCourse(courseId));
  };
  const createModuleForCourse = (req: Request, res: Response) => {
    const { courseId } = req.params;
    const module = { ...req.body, course: courseId };
    const newModule = dao.createModule(module);
    res.json(newModule);
  };
  const deleteModule = (req: Request, res: Response) => {
    const { moduleId } = req.params;
    if (!dao.findModuleById(moduleId)) {
      res.status(404).json({ message: `Can't find ${moduleId}` });
      return;
    }
    dao.deleteModule(moduleId);
    res.sendStatus(200);
  };
  app.get("/api/courses/:courseId/modules", findModulesForCourse);
  app.post("/api/courses/:courseId/modules", createModuleForCourse);
  app.delete("/api/modules/:moduleId", deleteModule);
}
