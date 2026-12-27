# Handoff — UPSC EDGE AI PDF extraction foundation

## Added
- `supabase/migrations/002_ai_question_extraction.sql`: private per-user extraction result table with RLS.
- `supabase/functions/extract-test/index.ts`: validates caller JWT and document ownership, downloads the paired private PDFs, submits them to OpenAI Responses API, and persists structured question data.
- `AI_EXTRACTION_SETUP.md`: deployment and secret setup instructions.
- Upload page: Extract questions action and editable JSON review area. Corrections can be saved; no question is marked approved.

## Required before live use
1. Apply migration 002 in Supabase SQL Editor.
2. From a computer with Supabase CLI installed, link project `lgbyvarwofmeicecwsoe`, set `OPENAI_API_KEY` as a Supabase secret, and deploy `extract-test`. See `AI_EXTRACTION_SETUP.md`.
3. Merge and deploy this PR, then test with a non-sensitive sample PDF pair.
4. Review API billing and provider data-retention terms before processing coaching material.

## Limitations
- The current review surface is an editable JSON editor, not yet a polished per-question form.
- Questions remain unapproved; full approval controls, test generation and reports are future phases.
- OCR quality and extraction accuracy need validation with varied PDFs.
- The function creates temporary OpenAI file objects; provider-side deletion/retention cleanup is a hardening task.
- Automated tests and Prettier checks have not been run in this tool session. CI must pass before merge.

## Security
- Never place `OPENAI_API_KEY` or Supabase service-role credentials in GitHub Pages or browser code.
- The Edge Function checks user identity and ownership before using the service-role client.
- Keep the Storage bucket private and RLS enabled.
