# UPSC EDGE AI PDF extraction setup

This phase adds a Supabase Edge Function. It keeps the OpenAI API key and Supabase service-role key on the server. Never add either secret to GitHub Pages or a browser JavaScript file.

## 1. Apply the database migration

In Supabase Dashboard → SQL Editor → New query, run the complete file:
`supabase/migrations/002_ai_question_extraction.sql`

It creates `public.test_extractions`, with owner-scoped RLS, for extracted questions and review status.

## 2. Deploy from the Supabase dashboard (no computer required)

1. Open Supabase Dashboard for project `lgbyvarwofmeicecwsoe`.
2. Open **Edge Functions** and create a function named `extract-test`.
3. Paste the complete contents of `supabase/functions/extract-test/index.ts` into the function editor.
4. Open **Edge Function Secrets** and add `OPENAI_API_KEY`. Do not put this key in GitHub or browser code.
5. Deploy the function.

Supabase provides its own project URL and service credentials to Edge Functions. Never copy the service-role key into this repository or the browser.

## 3. Current function contract

POST to `/functions/v1/extract-test` with the signed-in user's bearer token and JSON:
`{"documentId":"<test_documents.id>"}`

The function checks the caller's identity, verifies that the document belongs to that user, downloads both PDFs from the private bucket, sends them to the configured OpenAI model, and stores structured question data. The solution PDF is explicitly treated as the answer/explanation source. Missing, ambiguous or conflicting answers are flagged for review.

## 4. Important limitations

- AI extraction requires an OpenAI API account with API billing enabled and an API key configured as a Supabase secret.
- This first backend milestone returns and persists extracted question JSON. The interactive question-review editor and approval workflow are the next UI milestone.
- Scanned or low-quality PDFs may require OCR/manual correction. Never treat an uncertain AI answer as verified.
- Review the provider's current data-use and retention terms before uploading confidential or licensed coaching material.
- OpenAI file objects are created for processing. This initial version does not automatically delete them; do not treat the function as production-ready until cleanup/retention handling is implemented.
