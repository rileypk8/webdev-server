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
  const updateUser = (req: Request, res: Response) => {
    const userId = req.params.userId as string;
    const userUpdates = req.body;
    if (!dao.findUserById(userId)) {
      res.status(404).json({ message: `Can't find ${userId}` });
      return;
    }
    dao.updateUser(userId, userUpdates);
    currentUser = dao.findUserById(userId);
    res.json(currentUser);
  };
  const profile = (req: Request, res: Response) => {
    res.json(currentUser);
  };
  const signout = (req: Request, res: Response) => {
    currentUser = null;
    res.sendStatus(200);
  };
  app.post("/api/users/signup", signup);
  app.post("/api/users/signin", signin);
  app.post("/api/users/signout", signout);
  app.get("/api/users/profile", profile);
  app.put("/api/users/:userId", updateUser);
}
