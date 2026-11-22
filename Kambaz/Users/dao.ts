import { v4 as uuidv4 } from "uuid";
export default function UsersDao(db) {
  let { users } = db;
  const createUser = (user) => {
    const newUser = {
      firstName: "",
      lastName: "",
      email: "",
      role: "STUDENT",
      loginId: "",
      section: "",
      lastActivity: new Date().toISOString().slice(0, 10),
      totalActivity: "00:00:00",
      ...user,
      _id: uuidv4(),
    };
    users = [...users, newUser];
    return newUser;
  };
  const findUserByUsername = (username) =>
    users.find((user) => user.username === username);
  const findUserByCredentials = (username, password) =>
    users.find((user) => user.username === username && user.password === password);
  const findUserById = (userId) =>
    users.find((user) => user._id === userId);
  const updateUser = (userId, user) =>
    (users = users.map((u) => (u._id === userId ? user : u)));
  const deleteUser = (userId) =>
    (users = users.filter((u) => u._id !== userId));
  const findUsersForCourse = (courseId) =>
    users.filter((user) =>
      db.enrollments.some(
        (enrollment) => enrollment.user === user._id && enrollment.course === courseId,
      ),
    );
  return {
    createUser,
    findUserByUsername,
    findUserByCredentials,
    findUserById,
    updateUser,
    deleteUser,
    findUsersForCourse,
  };
}
