# UPSC EDGE AI PDF extraction setup

This phase adds a Supabase Edge Function. It keeps the OpenAI API key and Supabase service-role key on the server. Never add either secret to GitHub Pages or a browser JavaScript file.

## 1. Apply the database migration

In Supabase Dashboard → SQL Editor → New query, run the complete file:
`supabase/migrations/002_ai_question_extraction.sql`

It creates `public.test_extractions`, with owner-scoped RLS, for extracted questions and review status.

## 2. Install the Supabase CLI and deploy

From a computer with the repository checked out:

```bash
supabase login
supabase link --project-ref lgbyvarwofmeicecwsoe
supabase secrets set OPENAI_API_KEY=your_openai_api_key
supabase functions deploy extract-test
```

The Supabase project supplies SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY to Edge Functions. Do not paste the service-role key into this repository or the browser.

## 3. Current function contract

POST to `/functions/v1/extract-test` with the signed-in user's bearer token and JSON:
`{"documentId":"<test_documents.id>"}`

The function checks the caller's identity, verifies that the document belongs to that user, downloads both PDFs from the private bucket, sends them to the configured OpenAI model, and stores structured question data. The solution PDF is explicitly treated as the answer/explanation source. Missing, ambiguous or conflicting answers are flagged for review.

## 4. Important limitations

- AI extraction requires an OpenAI API account with API billing enabled and an API key configured as a Supabase secret.
- This first backend milestone returns and persists extracted question JSON. The interactive question-review editor and approval workflow are the next UI milestone.
- Scanned or low-quality PDFs may require OCR/manual correction. Never treat an uncertain AI answer as verified.
- Review the provider's current data-use and retention terms before uploading confidential or licensed coaching material.
- OpenAI file objects are created for processing; set an appropriate retention/deletion policy before production use.
