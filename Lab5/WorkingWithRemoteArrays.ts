import type { Express, Request, Response } from "express";
type Todo = {
  id: number;
  title: string;
  completed: boolean;
  description?: string;
};
let todos: Todo[] = [
  { id: 1, title: "Play the music", completed: false },
  { id: 2, title: "Light the lights", completed: true },
  { id: 3, title: "Put on makeup", completed: false },
  { id: 4, title: "Dress up right", completed: true },
];
export default function WorkingWithRemoteArrays(app: Express) {
  const getTodos = (req: Request, res: Response) => {
    const { completed } = req.query;
    if (completed !== undefined) {
      const completedBool = completed === "true";
      res.json(todos.filter((t) => t.completed === completedBool));
      return;
    }
    res.json(todos);
  };
  const createNewTodo = (req: Request, res: Response) => {
    const newTodo: Todo = {
      id: new Date().getTime(),
      title: "New Task",
      completed: false,
    };
    todos.push(newTodo);
    res.json(todos);
  };
  const postNewTodo = (req: Request, res: Response) => {
    const newTodo: Todo = { ...(req.body ?? {}), id: new Date().getTime() };
    todos.push(newTodo);
    res.json(newTodo);
  };
  const getTodoById = (req: Request, res: Response) => {
    const { id } = req.params;
    const todo = todos.find((t) => t.id === parseInt(id as string));
    res.json(todo);
  };
  const removeTodo = (req: Request, res: Response) => {
    const { id } = req.params;
    const todoIndex = todos.findIndex((t) => t.id === parseInt(id as string));
    if (todoIndex !== -1) {
      todos.splice(todoIndex, 1);
    }
    res.json(todos);
  };
  const deleteTodo = (req: Request, res: Response) => {
    const { id } = req.params;
    const todoIndex = todos.findIndex((t) => t.id === parseInt(id as string));
    if (todoIndex === -1) {
      res.status(404).json({ message: `Unable to delete Todo with ID ${id}` });
      return;
    }
    todos.splice(todoIndex, 1);
    res.sendStatus(200);
  };
  const updateTodo = (req: Request, res: Response) => {
    const { id } = req.params;
    const todoIndex = todos.findIndex((t) => t.id === parseInt(id as string));
    if (todoIndex === -1) {
      res.status(404).json({ message: `Unable to update Todo with ID ${id}` });
      return;
    }
    todos = todos.map((t) =>
      t.id === parseInt(id as string) ? { ...t, ...(req.body ?? {}) } : t
    );
    res.sendStatus(200);
  };
  const updateTodoTitle = (req: Request, res: Response) => {
    const { id, title } = req.params;
    const todo = todos.find((t) => t.id === parseInt(id as string));
    if (todo) {
      todo.title = title as string;
    }
    res.json(todos);
  };
  const updateTodoCompleted = (req: Request, res: Response) => {
    const { id, completed } = req.params;
    const todo = todos.find((t) => t.id === parseInt(id as string));
    if (todo) {
      todo.completed = completed === "true";
    }
    res.json(todos);
  };
  const updateTodoDescription = (req: Request, res: Response) => {
    const { id, description } = req.params;
    const todo = todos.find((t) => t.id === parseInt(id as string));
    if (todo) {
      todo.description = description as string;
    }
    res.json(todos);
  };
  app.get("/lab5/todos", getTodos);
  app.get("/lab5/todos/create", createNewTodo);
  app.post("/lab5/todos", postNewTodo);
  app.get("/lab5/todos/:id", getTodoById);
  app.put("/lab5/todos/:id", updateTodo);
  app.delete("/lab5/todos/:id", deleteTodo);
  app.get("/lab5/todos/:id/delete", removeTodo);
  app.get("/lab5/todos/:id/title/:title", updateTodoTitle);
  app.get("/lab5/todos/:id/completed/:completed", updateTodoCompleted);
  app.get("/lab5/todos/:id/description/:description", updateTodoDescription);
}
