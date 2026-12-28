// Deterministic parser for selectable-text MCQ PDFs. No AI/API calls.
export function parseMcqText(source) {
  const lines = String(source || "")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[\t\u00a0]+/g, " ").trim())
    .filter(Boolean);
  const starts = [];
  lines.forEach((line, index) => {
    const match = line.match(/^(\d+)[.)]\s*(.*)$/);
    if (match) starts.push({ index, number: Number(match[1]) });
  });
  const questions = [];
  starts.forEach((start, position) => {
    const end = starts[position + 1]?.index ?? lines.length;
    const block = lines.slice(start.index, end);
    const stemLines = [];
    const options = [];
    let active = -1;
    for (const line of block) {
      const option = line.match(/^(?:\(([A-D])\)|([A-D])[).:])\s*(.*)$/i);
      if (option) {
        active = (option[1] || option[2]).toUpperCase().charCodeAt(0) - 65;
        options[active] = option[3].trim();
      } else if (active >= 0) {
        options[active] = [options[active], line].filter(Boolean).join(" ");
      } else {
        stemLines.push(line);
      }
    }
    if (options.filter(Boolean).length >= 2 && stemLines.length) {
      questions.push({
        id: "q" + start.number,
        number: start.number,
        question: stemLines
          .join(" ")
          .replace(/^\d+[.)]\s*/, "")
          .trim(),
        options: ["A", "B", "C", "D"].map((letter, i) => options[i] || ""),
        correct: "",
      });
    }
  });
  return questions;
}


// Parse common numbered answer-key lines such as "1. A", "Q1: B" or "1 - (C)".
export function parseAnswerKeyText(source) {
  const answers = new Map();
  const lines = String(source || "")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[\t\u00a0]+/g, " ").trim())
    .filter(Boolean);

  for (const line of lines) {
    const match =
      line.match(
        /^(?:Q(?:uestion)?\s*)?(\d{1,4})\s*[).:=-]\s*\(?([A-D])\)?\.?$/i,
      ) || line.match(/^(\d{1,4})\s+\(?([A-D])\)?\.?$/i);
    if (match) {
      answers.set(Number(match[1]), match[2].toUpperCase());
    }
  }

  return answers;
}
