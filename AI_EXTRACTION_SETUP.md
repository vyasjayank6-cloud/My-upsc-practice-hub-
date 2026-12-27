# UPSC EDGE AI PDF extraction setup

This phase adds a Supabase Edge Function. It keeps the OpenAI API key and Supabase service-role key on the server. Never add either secret to GitHub Pages or a browser JavaScript file.

## 1. Apply the database migration

In Supabase Dashboard → SQL Editor → New query, run the complete file:
`supabase/migrations/002_ai_question_extraction.sql`

It creates `public.test_extractions`, with owner-scoped RLS, for extracted questions and review status.

## 2. Deploy from GitHub Actions (phone-friendly)

1. In the GitHub repository, open Settings → Secrets and variables → Actions → Repository secrets.
2. Add `SUPABASE_ACCESS_TOKEN` using a project-scoped Supabase access token with Edge Functions read/write permission.
3. In GitHub, open Actions → **Deploy UPSC EDGE extraction function** → Run workflow.
4. Wait for the workflow to finish successfully.

The workflow deploys `supabase/functions/extract-test/index.ts` to project `lgbyvarwofmeicecwsoe`. The OpenAI API key remains in Supabase Edge Function Secrets as `OPENAI_API_KEY`; it is not stored in GitHub. Supabase provides its own project URL and service credentials to Edge Functions. Never copy the service-role key into this repository or the browser.

For a future deployment, run the workflow again after the function code changes.

## 3. Current function contract

POST to `/functions/v1/extract-test` with the signed-in user's bearer token and JSON:
`{"documentId":"<test_documents.id>"}`

The function checks the caller's identity, verifies that the document belongs to that user, downloads both PDFs from the private bucket, sends them to the configured OpenAI model, and stores structured question data. The solution PDF is explicitly treated as the answer/explanation source. Missing, ambiguous or conflicting answers are flagged for review.

## 4. Important limitations

- AI extraction requires an OpenAI API account with API billing enabled and an API key configured as a Supabase secret.
- This first backend milestone returns and persists extracted question JSON. The interactive question-review editor and approval workflow are the next UI milestone.
- Scanned or low-quality PDFs may require OCR/manual correction. Never treat an uncertain AI answer as verified.
- Review the provider's current data-use and retention terms before uploading confidential or licensed coaching material.
- The function attempts to delete temporary OpenAI file objects after processing. Cleanup is best-effort and should be reviewed before production use.
