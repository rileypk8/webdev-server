import sanitizeHtml from "sanitize-html";
import EnrollmentModel from "../Enrollments/model";

// FACULTY and ADMIN can edit quizzes, like isFaculty in the client
export const canEditQuizzes = (user) =>
  user?.role === "FACULTY" || user?.role === "ADMIN";

const htmlOptions: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "strong", "b", "em", "i", "u", "s", "a", "ul", "ol", "li",
    "h1", "h2", "h3", "h4", "blockquote", "pre", "code", "span", "sub", "sup",
  ],
  allowedAttributes: {
    a: ["href", "target", "rel"],
    "*": ["class"],
  },
  allowedClasses: { "*": [/^ql-/] },
  allowedSchemes: ["http", "https", "mailto"],
  transformTags: {
    a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }),
  },
};

export const cleanHtml = (html) =>
  typeof html === "string" ? sanitizeHtml(html, htmlOptions) : html;

// clean the HTML fields of a quiz a client sent
export function cleanQuiz(quiz) {
  const cleaned = { ...quiz };
  if ("description" in cleaned) cleaned.description = cleanHtml(cleaned.description);
  if (Array.isArray(cleaned.questions)) {
    cleaned.questions = cleaned.questions.map((q) => ({
      ...q,
      question: cleanHtml(q.question),
    }));
  }
  return cleaned;
}

// graders also include TAs, who can't edit quizzes
export const canGradeQuizzes = (user) =>
  canEditQuizzes(user) || user?.role === "TA";

// what a student may see: no correct answers and no access code.
// without questions, only each question's id and points
export function withoutAnswers(quiz, withQuestions = true) {
  const { accessCode, questions, ...rest } = quiz.toObject();
  return {
    ...rest,
    hasAccessCode: !!accessCode,
    questions: questions.map(
      ({ correctAnswer, possibleAnswers, choices, ...question }) =>
        withQuestions
          ? { ...question, choices: choices.map(({ _id, text }) => ({ _id, text })) }
          : { _id: question._id, points: question.points },
    ),
  };
}

export const quizForUser = (quiz, user, withQuestions = false) =>
  canGradeQuizzes(user) ? quiz : withoutAnswers(quiz, withQuestions);

export const NOT_ENROLLED = "You're not enrolled in this course";

// admins see every course; everyone else only the ones they're enrolled in
export const inCourse = async (user, courseId) =>
  user?.role === "ADMIN" ||
  !!(await EnrollmentModel.exists({ user: user?._id, course: courseId }));
