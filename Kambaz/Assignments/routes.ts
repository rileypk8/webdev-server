import type { Express, Request, Response } from "express";
import AssignmentsDao from "./dao";
export default function AssignmentRoutes(app: Express) {
  const dao = AssignmentsDao();
  const findAssignmentsForCourse = async (req: Request, res: Response) => {
    res.json(await dao.findAssignmentsForCourse(req.params.courseId));
  };
  const createAssignmentForCourse = async (req: Request, res: Response) => {
    const created = await dao.createAssignment({
      ...req.body,
      course: req.params.courseId,
    });
    res.json(created);
  };
  const updateAssignment = async (req: Request, res: Response) => {
    const { assignmentId } = req.params;
    if (!await dao.findAssignmentById(assignmentId)) {
      res.status(404).json({ message: `Can't find ${assignmentId}` });
      return;
    }
    await dao.updateAssignment(assignmentId, req.body);
    res.json(await dao.findAssignmentById(assignmentId));
  };
  const deleteAssignment = async (req: Request, res: Response) => {
    const { assignmentId } = req.params;
    if (!await dao.findAssignmentById(assignmentId)) {
      res.status(404).json({ message: `Can't find ${assignmentId}` });
      return;
    }
    await dao.deleteAssignment(assignmentId);
    res.sendStatus(200);
  };
  app.get("/api/courses/:courseId/assignments", findAssignmentsForCourse);
  app.post("/api/courses/:courseId/assignments", createAssignmentForCourse);
  app.put("/api/assignments/:assignmentId", updateAssignment);
  app.delete("/api/assignments/:assignmentId", deleteAssignment);
}
