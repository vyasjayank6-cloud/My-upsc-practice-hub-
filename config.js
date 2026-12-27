// Instance configuration for OpenQuizzer.
// Edit this file to customize your quiz — title, description, and content catalog.
// See README.md for the full content format.

export const CONFIG = {
  title: "UPSC EDGE | Personal Test Workspace",
  description:
    "UPSC EDGE — your personal workspace for UPSC, RAS and competitive exam practice.",
  // maxProblems: 10, // Optional: Limit "Practice All" sessions to this many problems
  // timeLimit: 60, // Optional: Default seconds per question (0 or omit = disabled)
  // timeLimitOptions: [45, 60, 90], // Optional: Let learners choose a timer (Off is included)
  // Optional: weighted probability for question types (default: 1)
  // typeWeights: {
  //   "multiple-choice": 1,
  //   "numeric-input": 1,
  //   "ordering": 1,
  //   "multi-select": 1,
  //   "two-stage": 1,
  // },
  units: [
    {
      id: 2,
      title: "Indian Polity",
      chapters: [{ num: 1, title: "Historical Background", ready: true }],
    },
  ],
};
