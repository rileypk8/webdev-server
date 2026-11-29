import { v4 as uuidv4 } from "uuid";
import model from "./model";
export default function UsersDao(db) {
  const findAllUsers = () => model.find();
  const findUsersByRole = (role) => model.find({ role });
  const findUsersByPartialName = (partialName) => {
    // escape regex characters so they match literally
    const escaped = partialName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    return model.find({
      $or: [{ firstName: { $regex: regex } }, { lastName: { $regex: regex } }],
    });
  };
  const findUserById = (userId) => model.findById(userId);
  const findUserByUsername = (username) => model.findOne({ username });
  const findUserByCredentials = (username, password) =>
    model.findOne({ username, password });
  // keep the stored password when sent is empty.
  const updateUser = (userId, user) => {
    const { _id, password, ...updates } = user;
    if (password) updates.password = password;
    return model.updateOne({ _id: userId }, { $set: updates });
  };
  const deleteUser = (userId) => model.deleteOne({ _id: userId });
  const createUser = async (user) => {
    const created = await model.create({
      firstName: "",
      lastName: "",
      email: "",
      role: "STUDENT",
      loginId: "",
      section: "",
      lastActivity: new Date(),
      totalActivity: "00:00:00",
      ...user,
      _id: uuidv4(),
    });
    // don't return the password
    const { password, ...rest } = created.toObject();
    return rest;
  };
  const findUsersForCourse = (courseId) =>
    model.find({
      _id: {
        $in: db.enrollments
          .filter((enrollment) => enrollment.course === courseId)
          .map((enrollment) => enrollment.user),
      },
    });
  return {
    createUser,
    findAllUsers,
    findUsersByRole,
    findUsersByPartialName,
    findUserById,
    findUserByUsername,
    findUserByCredentials,
    updateUser,
    deleteUser,
    findUsersForCourse,
  };
}
