# Handoff — UPSC EDGE PDF intake and analysis requirements

## Completed
- Added `upload.html` as a standalone document intake screen.
- Captures exam, year, subject, test name and optional notes.
- Accepts one question-paper PDF and one answer-key/solution PDF.
- Validates file presence, size (25 MB maximum), and PDF signature.
- Produces a downloadable JSON metadata manifest after successful validation.
- Linked the dashboard's Upload question PDFs card to the new page.

## Important limitation
This phase does not upload or persist PDF bytes. The files remain selected in the browser session only. The manifest contains metadata, not the document contents. Cloud upload and AI extraction are not operational until a secure backend is configured. The app does not yet generate tests from uploaded PDFs or produce the requested post-test report.

## Required post-test experience
The reference design has two views:

### 1. Result
- Overall counts: correct, incorrect and unattempted.
- Attempted count, score and accuracy.
- Subject-wise table with total questions, attempted, correct, incorrect, marks and percentage.
- AIR, percentile and top-cohort averages only if reliable comparison/cohort data exists. Do not invent these values.

### 2. Detailed analysis
Show every question, in order, with four content sections:
1. **Question and subject** — question number, full question and options, subject/topic.
2. **Correct answer and classification** — correct option/answer, difficulty and question nature (for example, factual or conceptual) when supported by the source.
3. **Your response and marks** — selected answer or “Not attempted”, correctness status and marks awarded/deducted.
4. **Explanation** — explanation extracted from the uploaded solution PDF, preserving its meaning and relevant details.

Provide clear correct/incorrect/unattempted indicators and filters by status and subject. The detailed view should work on mobile without requiring a wide desktop table; use stacked question cards or an accessible horizontally scrollable table.

## Source and scoring rules
- Pair the question paper PDF with its answer-key/solution PDF.
- Use the solution PDF as the primary source for correct answers and explanations.
- Flag missing, ambiguous or conflicting answer-key entries for manual review. Never silently guess.
- Distinguish source-derived explanations from any AI-added clarification.
- Store the user's submitted response for every question so the final report can compare it with the verified key.
- Make marking configurable per test. Support the UPSC-style GS scheme (+2, -2/3, 0) when selected; do not assume every exam uses the same scheme.
- AIR, percentile and cohort averages require actual comparison data; otherwise omit them.

## Next implementation sequence
1. Configure private cloud storage, authentication and user-specific access policies.
2. Add secure PDF upload and document records.
3. Add server-side AI extraction and answer-key matching.
4. Add a manual review screen before test creation.
5. Generate the test and record submitted responses.
6. Build the result and detailed analysis report described above.

Never expose service-role credentials or private AI-provider keys in GitHub Pages frontend code.

## Validation
- Automated repository tests and Prettier checks have not been run in this environment.
