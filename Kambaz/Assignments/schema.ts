import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    _id: String,
    title: String,
    description: String,
    points: Number,
    due: String,
    available: String,
    availableUntil: String,
    course: String,
  },
  { collection: "assignments" },
);
export default schema;
