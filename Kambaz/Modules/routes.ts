import type { Express, Request, Response } from "express";
import ModulesDao from "./dao";
export default function ModuleRoutes(app: Express) {
  const dao = ModulesDao();
  const findModulesForCourse = async (req: Request, res: Response) => {
    const { courseId } = req.params;
    res.json(await dao.findModulesForCourse(courseId));
  };
  const createModuleForCourse = async (req: Request, res: Response) => {
    const { courseId } = req.params;
    const newModule = await dao.createModule({ ...req.body, course: courseId });
    res.json(newModule);
  };
  const deleteModule = async (req: Request, res: Response) => {
    const { moduleId } = req.params;
    if (!(await dao.findModuleById(moduleId))) {
      res.status(404).json({ message: `Can't find ${moduleId}` });
      return;
    }
    await dao.deleteModule(moduleId);
    res.sendStatus(200);
  };
  const updateModule = async (req: Request, res: Response) => {
    const { moduleId } = req.params;
    if (!(await dao.findModuleById(moduleId))) {
      res.status(404).json({ message: `Can't find ${moduleId}` });
      return;
    }
    const { _id, ...moduleUpdates } = req.body;
    void _id;
    await dao.updateModule(moduleId, moduleUpdates);
    res.json(await dao.findModuleById(moduleId));
  };
  app.get("/api/courses/:courseId/modules", findModulesForCourse);
  app.post("/api/courses/:courseId/modules", createModuleForCourse);
  app.delete("/api/modules/:moduleId", deleteModule);
  app.put("/api/modules/:moduleId", updateModule);
}
