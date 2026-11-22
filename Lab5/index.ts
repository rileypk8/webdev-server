import type { Express, Request, Response } from "express";
import PathParameters from "./PathParameters";
export default function Lab5(app: Express) {
  app.get("/lab5/welcome", (req: Request, res: Response) => {
    res.send("Welcome to Lab 5");
  });
  PathParameters(app);
}
