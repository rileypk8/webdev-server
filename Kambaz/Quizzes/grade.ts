const normalize = (text: string) => text.trim().toLowerCase();

// answers maps a question id to the student's answer: a choice id,
// "true"/"false", or the text typed into the blank
export default function gradeQuiz(quiz, answers: Record<string, string>) {
  const graded = quiz.questions.map((question) => {
    const answer = String(answers?.[question._id] ?? "");
    let correct = false;
    if (question.type === "MULTIPLE_CHOICE") {
      correct = question.choices.some((c) => c._id === answer && c.correct);
    } else if (question.type === "TRUE_FALSE") {
      correct = answer === String(question.correctAnswer);
    } else if (answer.trim()) {
      correct = question.possibleAnswers.some(
        (a) => normalize(a) === normalize(answer),
      );
    }
    return { question: question._id, answer, correct };
  });
  const score = quiz.questions.reduce(
    (sum, question, i) => sum + (graded[i].correct ? question.points : 0),
    0,
  );
  return { score, answers: graded };
}

// the correct answer of each question, as text
export function solutionsFor(quiz): Record<string, string> {
  const solutions = {};
  for (const question of quiz.questions) {
    solutions[question._id] =
      question.type === "MULTIPLE_CHOICE"
        ? question.choices.filter((c) => c.correct).map((c) => c.text).join(" / ")
        : question.type === "TRUE_FALSE"
          ? question.correctAnswer ? "True" : "False"
          : question.possibleAnswers.join(" / ");
  }
  return solutions;
}

// whether a student may see the correct answers after an attempt
export function canShowCorrect(quiz, attemptsUsed: number, now = new Date()) {
  const allowed = quiz.multipleAttempts ? quiz.howManyAttempts : 1;
  switch (quiz.showCorrectAnswers) {
    case "IMMEDIATELY":
      return true;
    case "AFTER_LAST_ATTEMPT":
      return attemptsUsed >= allowed;
    case "AFTER_DUE_DATE":
      return !!quiz.dueDate && now > quiz.dueDate;
    default:
      return false;
  }
}

// the points an answer earned: the grader's override, else full or none
export const pointsFor = (question, answer) =>
  answer?.points ?? (answer?.correct ? question.points : 0);

export function scoreAttempt(quiz, answers) {
  return quiz.questions.reduce(
    (sum, question) =>
      sum + pointsFor(question, answers.find((a) => a.question === question._id)),
    0,
  );
}
