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
