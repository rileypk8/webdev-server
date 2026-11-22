import type { Express, Request, Response } from "express";
import UsersDao from "./dao";
export default function UserRoutes(app: Express, db) {
  const dao = UsersDao(db);
  let currentUser = null;
  const signup = (req: Request, res: Response) => {
    if (!req.body.username || !req.body.password) {
      res.status(400).json({ message: "Username and password are required" });
      return;
    }
    const user = dao.findUserByUsername(req.body.username);
    if (user) {
      res.status(400).json({ message: "User already exists!" });
      return;
    }
    currentUser = dao.createUser(req.body);
    res.json(currentUser);
  };
  const signin = (req: Request, res: Response) => {
    const { username, password } = req.body;
    currentUser = dao.findUserByCredentials(username, password);
    res.json(currentUser);
  };
  app.post("/api/users/signup", signup);
  app.post("/api/users/signin", signin);
}
