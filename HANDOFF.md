# Handoff — UPSC EDGE AI extraction integration

## Current verified state
- Supabase migration 001 and migration 002 have been applied by the owner.
- Private paired PDF uploads and authenticated document listing were tested successfully.
- The `extract-test` Edge Function is deployed through GitHub Actions.
- PR #8 updated the browser UI to display JSON error details and removed the stale "AI extraction is not connected" message.

## This hardening change
- Reads current Supabase runtime keys from `SUPABASE_PUBLISHABLE_KEYS` and `SUPABASE_SECRET_KEYS`, default entry, with fallback to legacy `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`.
- Adds structured failure stages: `document_lookup`, `pdf_download`, `openai_file_upload`, `openai_response`, and `save_extraction`.
- Handles best-effort OpenAI file cleanup so network errors during deletion do not override an otherwise successful extraction.

## Required live verification
1. Confirm GitHub Actions CI passes and the automatic deploy workflow succeeds after merge.
2. Reload `upload.html` on the phone. The notice should say AI extraction is available.
3. Retry the existing saved document pair. Do not upload duplicates.
4. If the invocation still fails, the UI now reports the exact stage, error message and available error code. Use that response to continue diagnosis.

## Current limitations
- Question review is editable JSON, not yet a per-question visual editor.
- Questions remain unapproved until manually reviewed. Approval controls, test generation, timed attempts and performance reports are not yet implemented.
- OCR and extraction accuracy require validation against varied PDF layouts.
- OpenAI temporary-file deletion is best-effort; confirm current provider retention terms before treating this as production-grade.

## Security
- `OPENAI_API_KEY` remains in Supabase Edge Function Secrets only.
- Supabase project secret API key is obtained from the Supabase runtime, never stored in GitHub or browser code.
- Keep the storage bucket private and RLS enabled.
