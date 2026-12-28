import assert from "node:assert/strict";
import test from "node:test";
import { parseMcqText } from "./pdf-question-parser.js";

function questionBlock(number) {
  return [
    number + ". Which statement is correct for question " + number + "?",
    "(A) First option",
    "(B) Second option",
    "(C) Third option",
    "(D) Fourth option",
  ].join("\n");
}

test("parses a full-length paper with 100 questions", () => {
  const source = Array.from({ length: 100 }, (_, index) =>
    questionBlock(index + 1),
  ).join("\n");
  const questions = parseMcqText(source);

  assert.equal(questions.length, 100);
  assert.equal(questions[0].number, 1);
  assert.equal(questions[99].number, 100);
  assert.deepEqual(questions[99].options, [
    "First option",
    "Second option",
    "Third option",
    "Fourth option",
  ]);
});

test("supports question numbers longer than three digits", () => {
  const questions = parseMcqText(questionBlock(1000));

  assert.equal(questions.length, 1);
  assert.equal(questions[0].number, 1000);
  assert.equal(
    questions[0].question,
    "Which statement is correct for question 1000?",
  );
});

test("joins wrapped question stems and option text", () => {
  const source = [
    "1. Which of the following statements",
    "is correct?",
    "A. First part of the first option",
    "continued on the next line",
    "B. Second option",
    "C. Third option",
    "D. Fourth option",
  ].join("\n");
  const questions = parseMcqText(source);

  assert.equal(questions.length, 1);
  assert.equal(
    questions[0].question,
    "Which of the following statements is correct?",
  );
  assert.equal(
    questions[0].options[0],
    "First part of the first option continued on the next line",
  );
});

test("supports question numbers and stems split across lines", () => {
  const source = [
    "1.",
    "Which statement is correct?",
    "(A) First option",
    "B: Second option",
    "C) Third option",
    "D. Fourth option",
  ].join("\n");
  const questions = parseMcqText(source);

  assert.equal(questions.length, 1);
  assert.equal(questions[0].question, "Which statement is correct?");
  assert.deepEqual(questions[0].options, [
    "First option",
    "Second option",
    "Third option",
    "Fourth option",
  ]);
});

test("ignores numbered text that does not contain MCQ options", () => {
  const questions = parseMcqText(
    ["1. A heading without answer choices", "2. Another heading"].join("\n"),
  );

  assert.deepEqual(questions, []);
});
