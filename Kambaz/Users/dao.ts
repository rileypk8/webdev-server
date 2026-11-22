export default function UsersDao(db) {
  let { users } = db;
  const findUserByCredentials = (username, password) =>
    users.find((user) => user.username === username && user.password === password);
  return { findUserByCredentials };
}
