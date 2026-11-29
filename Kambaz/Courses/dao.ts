import { v4 as uuidv4 } from "uuid";
import model from "./model";
import moduleModel from "../Modules/model";
export default function CoursesDao(db) {
  function findAllCourses() {
    return model.find();
  }
  function findCourseById(courseId) {
    return model.findById(courseId);
  }
  async function findCoursesForEnrolledUser(userId) {
    const { enrollments } = db;
    const courses = await model.find();
    return courses.filter((course) =>
      enrollments.some(
        (enrollment) =>
          enrollment.user === userId && enrollment.course === course._id,
      ),
    );
  }
  function createCourse(course) {
    const newCourse = { ...course, _id: uuidv4() };
    return model.create(newCourse);
  }
  async function deleteCourse(courseId) {
    const status = await model.deleteOne({ _id: courseId });
    db.enrollments = db.enrollments.filter((enrollment) => enrollment.course !== courseId);
    await moduleModel.deleteMany({ course: courseId });
    db.assignments = db.assignments.filter((assignment) => assignment.course !== courseId);
    return status;
  }
  function updateCourse(courseId, courseUpdates) {
    return model.updateOne({ _id: courseId }, { $set: courseUpdates });
  }
  return {
    findAllCourses,
    findCourseById,
    findCoursesForEnrolledUser,
    createCourse,
    deleteCourse,
    updateCourse,
  };
}
