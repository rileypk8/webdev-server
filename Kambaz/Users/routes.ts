import type { Express, Request, Response } from "express";
import UsersDao from "./dao";
export default function UserRoutes(app: Express, db) {
  const dao = UsersDao(db);
  const isFacultyOrAdmin = (user) => user?.role === "FACULTY" || user?.role === "ADMIN";
  const requireFacultyOrAdmin = (req: Request, res: Response) => {
    const currentUser = req.session["currentUser"];
    if (!currentUser) {
      res.sendStatus(401);
      return false;
    }
    if (!isFacultyOrAdmin(currentUser)) {
      res.sendStatus(403);
      return false;
    }
    return true;
  };
  const signup = async (req: Request, res: Response) => {
    if (!req.body.username || !req.body.password) {
      res.status(400).json({ message: "Username and password are required" });
      return;
    }
    const user = await dao.findUserByUsername(req.body.username);
    if (user) {
      res.status(400).json({ message: "User already exists!" });
      return;
    }
    const currentUser = await dao.createUser(req.body);
    req.session["currentUser"] = currentUser;
    res.json(currentUser);
  };
  const signin = async (req: Request, res: Response) => {
    const { username, password } = req.body;
    const currentUser = await dao.findUserByCredentials(username, password);
    if (currentUser) {
      req.session["currentUser"] = currentUser;
      res.json(currentUser);
    } else {
      res.status(401).json({ message: "Unable to login. Try again later? I hope?" });
    }
  };
  const updateUser = async (req: Request, res: Response) => {
    const userId = req.params.userId as string;
    const userUpdates = req.body;
    const editingSelf = req.session["currentUser"]?._id === userId;
    if (!editingSelf && !requireFacultyOrAdmin(req, res)) return;
    if (!await dao.findUserById(userId)) {
      res.status(404).json({ message: `Can't find ${userId}` });
      return;
    }
    await dao.updateUser(userId, userUpdates);
    const updatedUser = await dao.findUserById(userId);
    if (req.session["currentUser"]?._id === userId) {
      req.session["currentUser"] = updatedUser;
    }
    res.json(updatedUser);
  };
  const profile = async (req: Request, res: Response) => {
    const currentUser = req.session["currentUser"];
    if (!currentUser) {
      res.sendStatus(401);
      return;
    }
    res.json(currentUser);
  };
  const signout = async (req: Request, res: Response) => {
    req.session.destroy(() => res.sendStatus(200));
  };
  const findUsersForCourse = async (req: Request, res: Response) => {
    res.json(await dao.findUsersForCourse(req.params.courseId));
  };
  const findAllUsers = async (req: Request, res: Response) => {
    const { role, name } = req.query;
    if (role) {
      res.json(await dao.findUsersByRole(role));
      return;
    }
    if (name) {
      res.json(await dao.findUsersByPartialName(name));
      return;
    }
    res.json(await dao.findAllUsers());
  };
  const findUserById = async (req: Request, res: Response) => {
    const user = await dao.findUserById(req.params.userId);
    if (!user) {
      res.status(404).json({ message: `Can't find ${req.params.userId}` });
      return;
    }
    res.json(user);
  };
  const createUser = async (req: Request, res: Response) => {
    if (!requireFacultyOrAdmin(req, res)) return;
    res.json(await dao.createUser(req.body));
  };
  const deleteUser = async (req: Request, res: Response) => {
    const { userId } = req.params;
    if (!requireFacultyOrAdmin(req, res)) return;
    if (!await dao.findUserById(userId)) {
      res.status(404).json({ message: `Can't find ${userId}` });
      return;
    }
    await dao.deleteUser(userId);
    // deleting yourself also ends your session.
    if (req.session["currentUser"]?._id === userId) {
      req.session.destroy(() => res.sendStatus(200));
      return;
    }
    res.sendStatus(200);
  };
  app.post("/api/users/signup", signup);
  app.post("/api/users/signin", signin);
  app.post("/api/users/signout", signout);
  app.get("/api/users/profile", profile);
  app.get("/api/courses/:courseId/users", findUsersForCourse);
  app.get("/api/users", findAllUsers);
  app.get("/api/users/:userId", findUserById);
  app.post("/api/users", createUser);
  app.put("/api/users/:userId", updateUser);
  app.delete("/api/users/:userId", deleteUser);
}
