import model from "./model";
export default function TodosDao() {
  const findAllTodos = () => model.find();
  const findTodosByCompleted = (completed) => model.find({ completed });
  const findTodoById = (todoId) => model.findById(todoId);
  const createTodo = (todo) => model.create(todo);
  const updateTodo = (todoId, todo) =>
    model.updateOne({ _id: todoId }, { $set: todo });
  const deleteTodo = (todoId) => model.deleteOne({ _id: todoId });
  return {
    findAllTodos,
    findTodosByCompleted,
    findTodoById,
    createTodo,
    updateTodo,
    deleteTodo,
  };
}
