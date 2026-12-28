import { parseMcqText } from "./pdf-question-parser.js";
const $ = (id) => document.getElementById(id);
let questions = [];
let responses = [];
async function readPdf(file) {
  const pdfjs = await import("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs";
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const content = await page.getTextContent();
    let line = "", lines = [], lastY = null;
    for (const item of content.items) {
      if (!("str" in item)) continue;
      const y = item.transform?.[5];
      if (lastY !== null && Math.abs(y - lastY) > 3) { if (line.trim()) lines.push(line.trim()); line = ""; }
      line += item.str + " ";
      lastY = y;
    }
    if (line.trim()) lines.push(line.trim());
    pages.push(lines.join("\n"));
  }
  return pages.join("\n");
}
function renderEditor() {
  const host = $("editor"); host.replaceChildren();
  questions.forEach((q, i) => {
    const card = document.createElement("article"); card.className = "q";
    const heading = document.createElement("strong"); heading.textContent = "Question " + (i + 1); card.append(heading);
    const stem = document.createElement("textarea"); stem.value = q.question; stem.setAttribute("aria-label", "Question text");
    stem.addEventListener("change", () => q.question = stem.value.trim()); card.append(stem);
    q.options.forEach((value, j) => {
      const label = document.createElement("label"); label.textContent = ["A","B","C","D"][j] + " option";
      const field = document.createElement("input"); field.value = value; field.setAttribute("aria-label", label.textContent);
      field.addEventListener("change", () => q.options[j] = field.value.trim()); label.append(field); card.append(label);
    });
    const answerLabel = document.createElement("label"); answerLabel.textContent = "Correct answer";
    const select = document.createElement("select");
    select.innerHTML = '<option value="">Choose correct answer</option><option>A</option><option>B</option><option>C</option><option>D</option>';
    select.value = q.correct; select.addEventListener("change", () => q.correct = select.value);
    answerLabel.append(select); card.append(answerLabel); host.append(card);
  });
}
function renderSheet() {
  const host = $("sheet"); host.replaceChildren();
  questions.forEach((q, i) => {
    const card = document.createElement("article"); card.className = "q";
    const title = document.createElement("strong"); title.textContent = "Q" + (i + 1) + ". " + q.question; card.append(title);
    const bubbles = document.createElement("div"); bubbles.className = "bubbles";
    ["A","B","C","D"].forEach((letter, j) => {
      const button = document.createElement("button"); button.type = "button";
      button.className = "bubble" + (responses[i] === letter ? " on" : "");
      button.textContent = letter; button.setAttribute("aria-label", "Question " + (i + 1) + " option " + letter);
      button.setAttribute("aria-pressed", String(responses[i] === letter));
      button.addEventListener("click", () => { responses[i] = letter; renderSheet(); });
      bubbles.append(button);
      const option = document.createElement("p"); option.textContent = letter + ". " + q.options[j]; card.append(option);
    });
    card.append(bubbles); host.append(card);
  });
  $("progress").textContent = responses.filter(Boolean).length + " of " + questions.length + " attempted";
}
$("extract").addEventListener("click", async () => {
  const file = $("pdf").files[0]; if (!file) { $("extract-status").textContent = "Choose a PDF first."; return; }
  $("extract").disabled = true; $("extract-status").textContent = "Reading selectable text in this browser…";
  try {
    const text = await readPdf(file);
    if (!text.trim()) throw new Error("No selectable text was found. This may be a scanned PDF.");
    questions = parseMcqText(text);
    if (!questions.length) throw new Error("No numbered MCQs with options A–D were detected. This PDF layout may need a different parser.");
    $("extract-status").textContent = questions.length + " questions detected. Please review them.";
    renderEditor(); $("review").classList.remove("hidden"); $("review").scrollIntoView({behavior:"smooth"});
  } catch (error) { $("extract-status").textContent = error.message || "Could not read this PDF."; }
  finally { $("extract").disabled = false; }
});
$("begin").addEventListener("click", () => {
  if (!questions.length || questions.some(q => !q.question.trim() || q.options.length !== 4 || q.options.some(o => !o.trim()) || !q.correct)) {
    $("review-status").textContent = "Check every question, all four options and its correct answer before starting."; return;
  }
  responses = questions.map(() => "");
  $("exam-title").textContent = $("testname").value.trim() || "OMR Test";
  $("review").classList.add("hidden"); $("exam").classList.remove("hidden"); renderSheet(); $("exam").scrollIntoView({behavior:"smooth"});
});
$("submit").addEventListener("click", () => {
  const host = $("result-list"); host.replaceChildren();
  let correct = 0, incorrect = 0, unattempted = 0;
  questions.forEach((q, i) => {
    const status = !responses[i] ? "Unattempted" : responses[i] === q.correct ? "Correct" : "Incorrect";
    if (status === "Correct") correct++; else if (status === "Incorrect") incorrect++; else unattempted++;
    const row = document.createElement("div"); row.className = "resultline";
    const name = document.createElement("strong"); name.textContent = "Q" + (i + 1) + " — " + status;
    name.className = status.toLowerCase(); row.append(name);
    const detail = document.createElement("div"); detail.className = "tag";
    detail.textContent = "Your answer: " + (responses[i] || "—") + " | Correct answer: " + q.correct; row.append(detail); host.append(row);
  });
  $("summary").textContent = correct + " correct · " + incorrect + " incorrect · " + unattempted + " unattempted";
  $("exam").classList.add("hidden"); $("result").classList.remove("hidden"); $("result").scrollIntoView({behavior:"smooth"});
});
$("again").addEventListener("click", () => location.reload());
