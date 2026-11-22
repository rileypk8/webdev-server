import type { Express, Request, Response } from "express";
import UsersDao from "./dao";
export default function UserRoutes(app: Express, db) {
  const dao = UsersDao(db);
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
    const currentUser = dao.createUser(req.body);
    req.session["currentUser"] = currentUser;
    res.json(currentUser);
  };
  const signin = (req: Request, res: Response) => {
    const { username, password } = req.body;
    const currentUser = dao.findUserByCredentials(username, password);
    if (currentUser) {
      req.session["currentUser"] = currentUser;
      res.json(currentUser);
    } else {
      res.status(401).json({ message: "Unable to login. Try again later? I hope?" });
    }
  };
  const updateUser = (req: Request, res: Response) => {
    const userId = req.params.userId as string;
    const userUpdates = req.body;
    if (!dao.findUserById(userId)) {
      res.status(404).json({ message: `Can't find ${userId}` });
      return;
    }
    dao.updateUser(userId, userUpdates);
    const updatedUser = dao.findUserById(userId);
    if (req.session["currentUser"]?._id === userId) {
      req.session["currentUser"] = updatedUser;
    }
    res.json(updatedUser);
  };
  const profile = (req: Request, res: Response) => {
    const currentUser = req.session["currentUser"];
    if (!currentUser) {
      res.sendStatus(401);
      return;
    }
    res.json(currentUser);
  };
  const signout = (req: Request, res: Response) => {
    req.session.destroy(() => res.sendStatus(200));
  };
  app.post("/api/users/signup", signup);
  app.post("/api/users/signin", signin);
  app.post("/api/users/signout", signout);
  app.get("/api/users/profile", profile);
  app.put("/api/users/:userId", updateUser);
}
