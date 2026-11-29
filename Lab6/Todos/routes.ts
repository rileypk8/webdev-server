import type { Express, Request, Response } from "express";
import mongoose from "mongoose";
import TodosDao from "./dao";
export default function TodoRoutes(app: Express) {
  const dao = TodosDao();
  // a malformed id would make findById throw instead of returning null
  const validId = (req: Request, res: Response) => {
    if (mongoose.isValidObjectId(req.params.todoId)) return true;
    res.status(404).json({ message: `Can't find ${req.params.todoId}` });
    return false;
  };
  const findTodos = async (req: Request, res: Response) => {
    const { completed } = req.query;
    if (completed !== undefined) {
      res.json(await dao.findTodosByCompleted(completed === "true"));
      return;
    }
    res.json(await dao.findAllTodos());
  };
  const findTodoById = async (req: Request, res: Response) => {
    if (!validId(req, res)) return;
    const todo = await dao.findTodoById(req.params.todoId);
    if (!todo) {
      res.status(404).json({ message: `Can't find ${req.params.todoId}` });
      return;
    }
    res.json(todo);
  };
  const createTodo = async (req: Request, res: Response) => {
    res.json(await dao.createTodo(req.body));
  };
  const updateTodo = async (req: Request, res: Response) => {
    if (!validId(req, res)) return;
    const { _id, ...updates } = req.body;
    void _id;
    const status = await dao.updateTodo(req.params.todoId, updates);
    if (status.matchedCount === 0) {
      res.status(404).json({ message: `Can't find ${req.params.todoId}` });
      return;
    }
    res.json(await dao.findTodoById(req.params.todoId));
  };
  const deleteTodo = async (req: Request, res: Response) => {
    if (!validId(req, res)) return;
    const status = await dao.deleteTodo(req.params.todoId);
    if (status.deletedCount === 0) {
      res.status(404).json({ message: `Can't find ${req.params.todoId}` });
      return;
    }
    res.sendStatus(200);
  };
  app.get("/lab6/todos", findTodos);
  app.get("/lab6/todos/:todoId", findTodoById);
  app.post("/lab6/todos", createTodo);
  app.put("/lab6/todos/:todoId", updateTodo);
  app.delete("/lab6/todos/:todoId", deleteTodo);
}
