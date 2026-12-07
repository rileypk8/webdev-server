// usage: npm run test:quizzes, with the server running on a freshly seeded database.
// makes its own quizzes and deletes them at the end; seeded quizzes are only read.
const API = process.env.API || "http://localhost:4000/api";

const session = () => {
  let cookie = "";
  return async (path, method = "GET", body) => {
    const res = await fetch(API + path, {
      method,
      headers: { "Content-Type": "application/json", cookie },
      body: body && JSON.stringify(body),
    });
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) cookie = setCookie.split(";")[0];
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {}
    return { status: res.status, body: json };
  };
};
const signin = async (username, password) => {
  const s = session();
  const { status } = await s("/users/signin", "POST", { username, password });
  if (status !== 200) throw new Error(`can't sign in as ${username}`);
  return s;
};

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failed++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const tf = (id, answer = true) => ({
  _id: id, type: "TRUE_FALSE", title: id, points: 1,
  question: `<p>question ${id}</p>`, choices: [], correctAnswer: answer, possibleAnswers: [],
});

const anon = session();
const faculty = await signin("bruce_banner", "banner123");
const ta = await signin("black_widow", "romanoff123");
const student = await signin("iron_man", "stark123");
const thor = await signin("thor_odinson", "mjolnir123");
const outsiderTa = await signin("pepper_potts", "potts123");
// a student in no courses, removed at the end
const outsider = session();
const outsiderName = `quiz_test_${Date.now()}`;
const outsiderUser = (
  await outsider("/users/signup", "POST", { username: outsiderName, password: "pw", role: "STUDENT" })
).body;

const made = [];
const makeQuiz = async (changes) => {
  const quiz = (await faculty("/courses/RS101/quizzes", "POST", {})).body;
  made.push(quiz._id);
  const res = await faculty(`/quizzes/${quiz._id}`, "PUT", {
    published: true, timeLimit: 0, questions: [tf("a"), tf("b", false)], ...changes,
  });
  if (res.status !== 200) throw new Error(`can't set up quiz: ${res.status}`);
  return quiz._id;
};

try {
  console.log("roles");
  check("signed out can't create", (await anon("/courses/RS101/quizzes", "POST", {})).status === 401);
  check("student can't create", (await student("/courses/RS101/quizzes", "POST", {})).status === 403);
  check("student can't edit", (await student("/quizzes/sample-muppet-trivia", "PUT", { title: "x" })).status === 403);
  check("student can't delete", (await student("/quizzes/sample-muppet-trivia", "DELETE")).status === 403);
  check("student can't preview", (await student("/quizzes/sample-muppet-trivia/preview", "POST", { answers: {} })).status === 403);
  check("TA can't edit", (await ta("/quizzes/sample-muppet-trivia", "PUT", { title: "x" })).status === 403);
  check("TA can preview", (await ta("/quizzes/sample-muppet-trivia/preview", "POST", { answers: {} })).status === 200);
  check("TA can't take", (await ta("/quizzes/sample-muppet-trivia/attempts/start", "POST", {})).status === 403);
  check("faculty can't take", (await faculty("/quizzes/sample-muppet-trivia/attempts/start", "POST", {})).status === 403);

  console.log("what students see");
  const before = (await student("/quizzes/demo-locked")).body;
  check("no access code", !("accessCode" in before) && before.hasAccessCode === true);
  check("no question text before starting", before.questions.every((q) => Object.keys(q).join() === "_id,points"));
  check("list has only ids and points", (await student("/courses/RS101/quizzes")).body.every((q) => q.questions.every((x) => Object.keys(x).join() === "_id,points")));
  check("no answer key before an attempt", (await student("/quizzes/sample-muppet-trivia/attempts/current")).body.solutions === null);
  check("graders see the full quiz", (await ta("/quizzes/demo-locked")).body.questions[0].question.includes("France"));
  const draft = await makeQuiz({ published: false });
  check("unpublished is a 404 for students", (await student(`/quizzes/${draft}`)).status === 404);
  check("unpublished is left out of the list", !(await student("/courses/RS101/quizzes")).body.some((q) => q._id === draft));

  console.log("enrollment");
  check("signed out can't list", (await anon("/courses/RS101/quizzes")).status === 401);
  check("student outside the course can't list", (await outsider("/courses/RS101/quizzes")).status === 403);
  check("student outside the course can't open a quiz", (await outsider("/quizzes/sample-muppet-trivia")).status === 403);
  check("student outside the course can't start", (await outsider("/quizzes/sample-muppet-trivia/attempts/start", "POST", {})).status === 403);
  check("TA outside the course can't grade", (await outsiderTa("/quizzes/sample-muppet-trivia/attempts")).status === 403);

  console.log("editing");
  check("bad quiz type is a 400", (await faculty(`/quizzes/${draft}`, "PUT", { quizType: "BOGUS" })).status === 400);
  const dirty = '<p onclick="x()">ok <b>bold</b></p><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">l</a>';
  const cleaned = (await faculty(`/quizzes/${draft}`, "PUT", { description: dirty, questions: [{ ...tf("a"), question: dirty }] })).body;
  check("description sanitized", !/script|onclick|onerror|javascript:|<img/i.test(cleaned.description) && cleaned.description.includes("<b>bold</b>"));
  check("question sanitized", !/script|onerror|<img/i.test(cleaned.questions[0].question));

  const empty = (await faculty("/courses/RS101/quizzes", "POST", {})).body;
  made.push(empty._id);
  const emptyPublish = await faculty(`/quizzes/${empty._id}`, "PUT", { published: true });
  check("can't publish without questions", emptyPublish.status === 400 && /question/.test(emptyPublish.body?.message));
  check("can't create published without questions", (await faculty("/courses/RS101/quizzes", "POST", { published: true })).status === 400);
  const live = await makeQuiz({});
  check("can't remove every question from a published quiz", (await faculty(`/quizzes/${live}`, "PUT", { questions: [] })).status === 400);
  check("can unpublish and empty it", (await faculty(`/quizzes/${live}`, "PUT", { published: false, questions: [] })).status === 200);

  console.log("taking a quiz");
  const coded = await makeQuiz({ accessCode: "open", multipleAttempts: true, howManyAttempts: 2, showCorrectAnswers: "AFTER_LAST_ATTEMPT" });
  check("submit without starting is refused", (await student(`/quizzes/${coded}/attempts`, "POST", { answers: {} })).status === 403);
  check("wrong access code is refused", (await student(`/quizzes/${coded}/attempts/start`, "POST", { accessCode: "nope" })).status === 403);
  const start = await student(`/quizzes/${coded}/attempts/start`, "POST", { accessCode: "open" });
  check("start sends questions without answers", start.status === 200 && start.body.quiz.questions[0].question.includes("question a") && !JSON.stringify(start.body.quiz).includes("correctAnswer"));
  const resume = await student(`/quizzes/${coded}/attempts/start`, "POST", { accessCode: "open" });
  check("starting again resumes the same attempt", resume.body.attempt === start.body.attempt && resume.body.startedAt === start.body.startedAt);
  const twice = await Promise.all([1, 2].map(() => student(`/quizzes/${coded}/attempts`, "POST", { answers: { a: "true", b: "true" } })));
  const afterOne = (await student(`/quizzes/${coded}/attempts/current`)).body;
  check("two submits at once store one attempt", twice.filter((r) => r.status === 200).length === 1 && afterOne.count === 1, twice.map((r) => r.status).join());
  check("graded on the server", afterOne.latest.score === 1);
  check("answers hidden while attempts remain", afterOne.solutions === null);
  await student(`/quizzes/${coded}/attempts/start`, "POST", { accessCode: "open" });
  check("answers hidden during the last attempt", (await student(`/quizzes/${coded}/attempts/current`)).body.solutions === null);
  await student(`/quizzes/${coded}/attempts`, "POST", { answers: {} });
  check("answers shown after the last attempt", (await student(`/quizzes/${coded}/attempts/current`)).body.solutions?.b === "False");
  check("no attempts left", (await student(`/quizzes/${coded}/attempts/start`, "POST", { accessCode: "open" })).status === 403);
  check("seeded attempt shows its answers", (await thor("/quizzes/sample-muppet-trivia/attempts/current")).body.solutions?.s2 === "Animal");

  console.log("grading");
  const graded = (await ta(`/quizzes/${coded}/attempts`)).body;
  const mine = graded.students.find((s) => s.user.username === "iron_man")?.latest;
  check("TA sees the student's last attempt", mine?.attempt === 2);
  const points = (p, who = ta) => who(`/quizzes/${coded}/attempts/${mine._id}/answers/a`, "PUT", { points: p });
  check("student can't change points", (await points(1, student)).status === 403);
  check("points above the question's are a 400", (await points(2)).status === 400);
  check("override changes the score", (await points(0.5)).body.score === 0.5);
  check("clearing the override restores it", (await points(null)).body.score === 0);

  console.log("time limit (about 20 seconds)");
  const timed = await makeQuiz({ timeLimit: 0.05, multipleAttempts: true, howManyAttempts: 2 });
  await student(`/quizzes/${timed}/attempts/start`, "POST", {});
  const save = await student(`/quizzes/${timed}/attempts/current/answers`, "PUT", { answers: { a: "true", nope: "x" } });
  check("answers saved while taking", save.status === 200);
  const resumed = await student(`/quizzes/${timed}/attempts/start`, "POST", {});
  check("resuming brings the saved answers back", JSON.stringify(resumed.body.answers) === '{"a":"true"}');
  await sleep(19000);
  const late = await student(`/quizzes/${timed}/attempts`, "POST", { answers: { a: "true", b: "false" } });
  check("a late submit is refused", late.status === 403);
  const afterLate = (await student(`/quizzes/${timed}/attempts/current`)).body;
  check("the late attempt is graded on its saved answers", afterLate.count === 1 && afterLate.latest.score === 1);
  check("no saving after the time runs out", (await student(`/quizzes/${timed}/attempts/current/answers`, "PUT", { answers: {} })).status === 403);
} finally {
  for (const id of made) await faculty(`/quizzes/${id}`, "DELETE");
  if (outsiderUser?._id) await faculty(`/users/${outsiderUser._id}`, "DELETE");
}
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
