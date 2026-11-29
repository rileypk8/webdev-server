import type { Express, Request, Response } from "express";
import mongoose from "mongoose";
import TodoRoutes from "./Todos/routes";
export default function Lab6(app: Express) {
  // never report the connection string; it can hold a password
  app.get("/lab6/status", (req: Request, res: Response) => {
    const configured = !!process.env.DATABASE_CONNECTION_STRING;
    const status: { mongo: boolean; database: string; note?: string } = {
      mongo: mongoose.connection.readyState === 1,
      database: configured ? mongoose.connection.name : "not configured",
    };
    if (!configured) status.note = "DATABASE_CONNECTION_STRING is not set.";
    res.json(status);
  });
  TodoRoutes(app);
}
