import mongoose from "mongoose";
const courseSchema = new mongoose.Schema(
  {
    _id: String,
    name: String,
    number: String,
    credits: Number,
    description: String,
    startDate: String,
    endDate: String,
    department: String,
    image: String,
    term: String,
  },
  { collection: "courses" },
);
export default courseSchema;
