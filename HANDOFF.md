# Handoff — UPSC EDGE PDF intake

## Completed
- Added `upload.html` as a standalone document intake screen.
- Captures exam, year, subject, test name and optional notes.
- Accepts one question-paper PDF and one answer-key/solution PDF.
- Validates file presence, size (25 MB maximum), and PDF signature.
- Produces a downloadable JSON metadata manifest after successful validation.
- Linked the dashboard's Upload question PDFs card to the new page.

## Important limitation
This phase does not upload or persist PDF bytes. The files remain selected in the browser session only. The manifest contains metadata, not document contents. Cloud upload and AI extraction must not be described as operational until a secure backend is configured.

## Next decisions / work
- Choose and configure private cloud storage and an authenticated backend.
- Store documents in a private bucket; enforce user-specific access policies.
- Add upload progress, retry handling, deletion and document status.
- Add AI extraction as a server-side job; never expose provider secrets in GitHub Pages.

## Validation
- Automated repository tests and Prettier checks have not been run in this environment.
