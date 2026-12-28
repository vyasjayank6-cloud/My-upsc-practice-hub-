# Handoff — Full-length browser OMR test

## Implemented in this PR
- PDF.js extracts selectable text locally in the browser; this OMR workflow makes no OpenAI/API calls.
- The deterministic parser supports 100+ questions without a fixed 100-question cap, including question numbers with more than three digits, wrapped stems and common A–D label styles.
- Review allows correction of extracted question text/options and requires a correct answer for every question before starting.
- Exam mode shows one question at a time with previous/next navigation, a numbered question palette, clear response and mark-for-review controls.
- The duration is configurable (120 minutes by default); the test submits automatically when the timer reaches zero.
- Exam options display circular A–D OMR bubbles with a selected state. Results contain only correct, incorrect and unattempted totals plus each question's status and answer comparison.
- The PDF upload page links directly to the free OMR builder. The separate legacy extraction action is labelled as paid AI extraction.

## Known limitations
- Scanned/image-only PDFs are not supported; PDFs must contain selectable text.
- Parsing is deterministic and layout-dependent. Review every extracted question and option before starting.
- An optional selectable-text solution PDF can populate answers when it uses supported numbered formats (for example, `1. A`, `Q2: B`, or `3 - C`). Matched answers are filled by question number and must be verified; unmatched answers remain manual.
- PDF.js is loaded from cdnjs, so an internet connection is required to load the library. The OMR extraction itself has no API charge.
- A real 100-question PDF from the user's saved cloud documents was not available to this branch's automated tests. Mobile use with that exact PDF still needs a live user-side smoke test.

## Automated validation
- `npm test` runs the existing engine suite and parser regression tests, including a 100-question fixture.
- `npm run format:check` checks repository formatting.
- `npm run lint:content` checks the existing content library.
