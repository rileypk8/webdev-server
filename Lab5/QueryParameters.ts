import type { Express, Request, Response } from "express";
export default function QueryParameters(app: Express) {
  const calculator = (req: Request, res: Response) => {
    const { a, b, operation } = req.query as {
      a: string;
      b: string;
      operation: string;
    };
    let result = "";
    switch (operation) {
      case "add":
        result = (parseInt(a) + parseInt(b)).toString();
        break;
      case "subtract":
        result = (parseInt(a) - parseInt(b)).toString();
        break;
      case "multiply":
        result = (parseInt(a) * parseInt(b)).toString();
        break;
      case "divide":
        if (parseInt(b) === 0) {
          res.status(400).send("Cannot divide by zero");
          return;
        }
        result = (parseInt(a) / parseInt(b)).toString();
        break;
      default:
        result = "Invalid operation";
    }
    res.send(result);
  };
  app.get("/lab5/calculator", calculator);
}
