import { parseAnswerKeyText, parseMcqText } from "./pdf-question-parser.js";

const $ = (id) => document.getElementById(id);
let questions = [];
let responses = [];
let markedForReview = new Set();
let currentIndex = 0;
let remainingSeconds = 0;
let timerHandle = null;
let submitted = false;

async function readPdf(file) {
  const pdfjs =
    await import("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs";
  const pdf = await pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
  }).promise;
  const pages = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    let line = "";
    let lines = [];
    let lastY = null;
    for (const item of content.items) {
      if (!("str" in item)) continue;
      const y = item.transform?.[5];
      if (lastY !== null && Math.abs(y - lastY) > 3) {
        if (line.trim()) lines.push(line.trim());
        line = "";
      }
      line += item.str + " ";
      lastY = y;
    }
    if (line.trim()) lines.push(line.trim());
    pages.push(lines.join("\n"));
  }
  return pages.join("\n");
}

function renderEditor() {
  const host = $("editor");
  host.replaceChildren();
  $("review-count").textContent =
    questions.length +
    " questions detected. Review each question and its four options.";
  questions.forEach((question, index) => {
    const card = document.createElement("article");
    card.className = "q";
    const heading = document.createElement("strong");
    heading.textContent = "Question " + (index + 1);
    card.append(heading);
    const stem = document.createElement("textarea");
    stem.value = question.question;
    stem.setAttribute("aria-label", "Question " + (index + 1) + " text");
    stem.addEventListener("change", () => {
      question.question = stem.value.trim();
    });
    card.append(stem);
    question.options.forEach((value, optionIndex) => {
      const row = document.createElement("div");
      row.className = "review-option";
      const letter = ["A", "B", "C", "D"][optionIndex];
      const bubble = document.createElement("span");
      bubble.className = "bubble";
      bubble.textContent = letter;
      const field = document.createElement("input");
      field.value = value;
      field.setAttribute(
        "aria-label",
        letter + " option for question " + (index + 1),
      );
      field.addEventListener("change", () => {
        question.options[optionIndex] = field.value.trim();
      });
      row.append(bubble, field);
      card.append(row);
    });
    const answerLabel = document.createElement("label");
    answerLabel.textContent = "Correct answer";
    const select = document.createElement("select");
    select.innerHTML =
      '<option value="">Choose correct answer</option><option value="A">A</option><option value="B">B</option><option value="C">C</option><option value="D">D</option>';
    select.value = question.correct;
    const saveCorrectAnswer = () => {
      question.correct = select.value;
    };
    select.addEventListener("input", saveCorrectAnswer);
    select.addEventListener("change", saveCorrectAnswer);
    select.addEventListener("blur", saveCorrectAnswer);
    answerLabel.append(select);
    card.append(answerLabel);
    host.append(card);
  });
}

function renderQuestion() {
  const question = questions[currentIndex];
  const host = $("question-area");
  host.replaceChildren();

  const card = document.createElement("article");
  card.className = "exam-question-card";

  const heading = document.createElement("div");
  heading.className = "exam-question-heading";
  heading.textContent =
    "Question " + (currentIndex + 1) + " of " + questions.length;
  card.append(heading);

  const stem = document.createElement("p");
  stem.className = "exam-question-stem";
  stem.textContent = question.question;
  card.append(stem);

  question.options.forEach((optionText, optionIndex) => {
    const letter = ["A", "B", "C", "D"][optionIndex];
    const label = document.createElement("label");
    label.className = "option";
    if (responses[currentIndex] === letter) label.classList.add("selected");

    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "current-answer";
    radio.value = letter;
    radio.checked = responses[currentIndex] === letter;
    radio.addEventListener("change", () => {
      responses[currentIndex] = letter;
      card.querySelectorAll(".option").forEach((option) => {
        option.classList.remove("selected");
      });
      label.classList.add("selected");
      renderProgress();
      renderPalette();
    });

    const bubble = document.createElement("span");
    bubble.className = "bubble";
    bubble.textContent = letter;

    const text = document.createElement("span");
    text.textContent = optionText;
    label.append(radio, bubble, text);
    card.append(label);
  });

  host.append(card);
  $("previous").disabled = currentIndex === 0;
  $("next").disabled = currentIndex === questions.length - 1;
  $("next").textContent =
    currentIndex === questions.length - 1 ? "Last Question" : "Save and Next";
  $("mark-review").textContent = markedForReview.has(currentIndex)
    ? "Remove review mark"
    : "Mark for review";
  renderProgress();
  renderPalette();
}

function renderProgress() {
  const attempted = responses.filter(Boolean).length;
  $("progress").textContent =
    "Attempted: " +
    attempted +
    " / " +
    questions.length +
    " · Unattempted: " +
    (questions.length - attempted);
}

function renderPalette() {
  const host = $("navgrid");
  host.replaceChildren();
  questions.forEach((question, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "navbtn";
    if (responses[index]) button.classList.add("answered");
    if (markedForReview.has(index)) button.classList.add("review");
    if (index === currentIndex) button.classList.add("current");
    button.textContent = String(index + 1);
    button.setAttribute("aria-label", "Go to question " + (index + 1));
    button.addEventListener("click", () => {
      currentIndex = index;
      renderQuestion();
    });
    host.append(button);
  });
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return (
    String(minutes).padStart(2, "0") + ":" + String(remainder).padStart(2, "0")
  );
}

function updateTimer() {
  $("timer").textContent = formatTime(remainingSeconds);
  $("timer").classList.toggle("warning", remainingSeconds <= 300);
  if (remainingSeconds <= 0) submitTest(true);
}

function startTimer(minutes) {
  remainingSeconds = minutes * 60;
  updateTimer();
  timerHandle = setInterval(() => {
    if (submitted) return;
    remainingSeconds -= 1;
    updateTimer();
  }, 1000);
}

function submitTest(timeExpired = false) {
  if (submitted) return;
  const unanswered = responses.filter((answer) => !answer).length;
  const message = timeExpired
    ? "Time is over. Submit your test now?"
    : "Submit the full test? " + unanswered + " question(s) are unattempted.";
  if (!timeExpired && !window.confirm(message)) return;
  submitted = true;
  if (timerHandle) clearInterval(timerHandle);
  const host = $("result-list");
  host.replaceChildren();
  let correct = 0;
  let incorrect = 0;
  let unattempted = 0;
  questions.forEach((question, index) => {
    const status = !responses[index]
      ? "Unattempted"
      : responses[index] === question.correct
        ? "Correct"
        : "Incorrect";
    if (status === "Correct") correct += 1;
    else if (status === "Incorrect") incorrect += 1;
    else unattempted += 1;
    const row = document.createElement("div");
    row.className = "resultline";
    const heading = document.createElement("strong");
    heading.className = status.toLowerCase();
    heading.textContent = "Q" + (index + 1) + " — " + status;
    row.append(heading);
    const detail = document.createElement("div");
    detail.textContent =
      "Your answer: " +
      (responses[index] || "—") +
      " | Correct answer: " +
      question.correct;
    row.append(detail);
    host.append(row);
  });
  $("summary").textContent =
    correct +
    " correct · " +
    incorrect +
    " incorrect · " +
    unattempted +
    " unattempted";
  $("exam").classList.add("hidden");
  $("result").classList.remove("hidden");
  $("result").scrollIntoView({ behavior: "smooth" });
}

$("extract-key").addEventListener("click", async () => {
  const file = $("solution-pdf").files[0];
  if (!file) {
    $("solution-status").textContent = "Choose a solution PDF first.";
    return;
  }
  $("extract-key").disabled = true;
  $("solution-status").textContent = "Reading the solution PDF…";
  try {
    const solutionText = await readPdf(file);
    if (!solutionText.trim()) {
      throw new Error("No selectable text was found in the solution PDF.");
    }
    const answerKey = parseAnswerKeyText(solutionText);
    if (!answerKey.size) {
      throw new Error(
        "No supported numbered answers were detected. Enter the answer key manually.",
      );
    }
    let matched = 0;
    questions.forEach((question) => {
      const answer = answerKey.get(Number(question.number));
      if (answer) {
        question.correct = answer;
        matched += 1;
      }
    });
    renderEditor();
    const missing = questions.length - matched;
    $("solution-status").textContent =
      matched +
      " answer(s) matched to your questions. " +
      missing +
      " question(s) still need a manually entered answer. Verify every detected answer before starting.";
  } catch (error) {
    $("solution-status").textContent =
      error.message || "Could not read the solution PDF.";
  } finally {
    $("extract-key").disabled = false;
  }
});

$("extract").addEventListener("click", async () => {
  const file = $("pdf").files[0];
  if (!file) {
    $("extract-status").textContent = "Choose a PDF first.";
    return;
  }
  $("extract").disabled = true;
  $("extract-status").textContent = "Reading selectable text in this browser…";
  try {
    const extractedText = await readPdf(file);
    if (!extractedText.trim())
      throw new Error(
        "No selectable text was found. This may be a scanned PDF.",
      );
    questions = parseMcqText(extractedText);
    if (!questions.length)
      throw new Error(
        "No numbered MCQs with A–D options were detected. This PDF layout may need a different parser.",
      );
    const incomplete = questions.filter((question) =>
      question.options.some((option) => !option.trim()),
    );
    if (incomplete.length) {
      $("extract-status").textContent =
        questions.length +
        " question blocks detected, but " +
        incomplete.length +
        " have missing options. Review and complete them before starting.";
    } else {
      $("extract-status").textContent =
        questions.length + " questions detected. Please review them.";
    }
    renderEditor();
    $("review").classList.remove("hidden");
    $("review").scrollIntoView({ behavior: "smooth" });
  } catch (error) {
    $("extract-status").textContent =
      error.message || "Could not read this PDF.";
  } finally {
    $("extract").disabled = false;
  }
});

$("begin").addEventListener("click", () => {
  // Read the visible mobile select values immediately before validation.
  // This prevents a recently changed dropdown from being missed by a delayed
  // change/blur event on mobile browsers.
  $("editor")
    .querySelectorAll(".q")
    .forEach((card, index) => {
      const select = card.querySelector("select");
      if (questions[index] && select) {
        questions[index].correct = select.value;
      }
    });
  const duration = Number($("duration").value);
  const invalidQuestions = questions
    .map((question, index) => ({
      number: index + 1,
      invalid:
        !question.question.trim() ||
        question.options.length !== 4 ||
        question.options.some((option) => !option.trim()) ||
        !["A", "B", "C", "D"].includes(question.correct),
    }))
    .filter((item) => item.invalid)
    .map((item) => item.number);

  if (!questions.length || invalidQuestions.length) {
    const preview = invalidQuestions.slice(0, 12).join(", ");
    const remaining =
      invalidQuestions.length > 12
        ? " and " + (invalidQuestions.length - 12) + " more"
        : "";
    $("review-status").textContent = !questions.length
      ? "No questions were detected. Upload a question PDF and extract it first."
      : "Cannot start yet. Check question(s) " +
        preview +
        remaining +
        ": each needs question text, four options and a correct answer (A–D).";
    const firstInvalid = invalidQuestions[0];
    if (firstInvalid) {
      const card = $("editor").querySelectorAll(".q")[firstInvalid - 1];
      card?.scrollIntoView({ behavior: "smooth", block: "center" });
      card?.querySelector("select")?.focus({
        preventScroll: true,
      });
    }
    return;
  }
  $("review-status").textContent = "";
  if (!Number.isInteger(duration) || duration < 1 || duration > 600) {
    $("review-status").textContent =
      "Enter a test duration between 1 and 600 minutes.";
    return;
  }
  responses = questions.map(() => "");
  markedForReview = new Set();
  currentIndex = 0;
  submitted = false;
  $("exam-title").textContent =
    $("testname").value.trim() || "Full-Length OMR Test";
  $("review").classList.add("hidden");
  $("exam").classList.remove("hidden");
  renderQuestion();
  startTimer(duration);
  $("exam").scrollIntoView({ behavior: "smooth" });
});

$("previous").addEventListener("click", () => {
  if (currentIndex > 0) {
    currentIndex -= 1;
    renderQuestion();
  }
});
$("next").addEventListener("click", () => {
  if (currentIndex < questions.length - 1) {
    currentIndex += 1;
    renderQuestion();
  }
});
$("clear").addEventListener("click", () => {
  responses[currentIndex] = "";
  renderQuestion();
});
$("mark-review").addEventListener("click", () => {
  if (markedForReview.has(currentIndex)) markedForReview.delete(currentIndex);
  else markedForReview.add(currentIndex);
  renderQuestion();
});
$("submit").addEventListener("click", () => submitTest(false));
$("again").addEventListener("click", () => window.location.reload());
