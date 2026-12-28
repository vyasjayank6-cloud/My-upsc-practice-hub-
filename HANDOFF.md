# Handoff — Full-length browser OMR test

## Completed in this PR
- PDF.js extracts selectable text in the browser; no paid AI API is called.
- The parser and review workflow support 100+ question papers; there is no 100-question cap.
- Exam mode displays one question at a time with a numbered question palette, previous/next navigation, clear response and mark-for-review controls.
- Test duration is configurable, defaults to 120 minutes, and submits automatically at zero.
- Results show only correct, incorrect and unattempted counts plus each question status and answer comparison.

## Limitations to verify
- Scanned/image-only PDFs are not supported.
- The deterministic parser expects numbered questions and A–D options. Review all extracted content before starting.
- The correct answer for every question must be entered manually; the paired solution PDF is not parsed in this version.
- PDF.js is loaded from cdnjs, so internet access is required to load the library. There is no AI API charge.

## Validation
- Run `node --test openquizzer.test.js`, `npm run format:check`, and `npm run lint:content` in CI before merge.
- Manually test a 100-question selectable-text PDF on mobile and confirm question palette navigation, timer expiry and minimal results.

