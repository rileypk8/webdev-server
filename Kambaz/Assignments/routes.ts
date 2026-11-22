import type { Express, Request, Response } from "express";
import AssignmentsDao from "./dao";
export default function AssignmentRoutes(app: Express, db) {
  const dao = AssignmentsDao(db);
  const findAssignmentsForCourse = (req: Request, res: Response) => {
    res.json(dao.findAssignmentsForCourse(req.params.courseId));
  };
  const createAssignmentForCourse = (req: Request, res: Response) => {
    const created = dao.createAssignment({
      ...req.body,
      course: req.params.courseId,
    });
    res.json(created);
  };
  const updateAssignment = (req: Request, res: Response) => {
    if (!dao.findAssignmentById(req.params.assignmentId)) {
      res.status(404).json({ message: `Can't find ${req.params.assignmentId}` });
      return;
    }
    res.json(dao.updateAssignment(req.params.assignmentId, req.body));
  };
  const deleteAssignment = (req: Request, res: Response) => {
    if (!dao.findAssignmentById(req.params.assignmentId)) {
      res.status(404).json({ message: `Can't find ${req.params.assignmentId}` });
      return;
    }
    dao.deleteAssignment(req.params.assignmentId);
    res.sendStatus(200);
  };
  app.get("/api/courses/:courseId/assignments", findAssignmentsForCourse);
  app.post("/api/courses/:courseId/assignments", createAssignmentForCourse);
  app.put("/api/assignments/:assignmentId", updateAssignment);
  app.delete("/api/assignments/:assignmentId", deleteAssignment);
}
