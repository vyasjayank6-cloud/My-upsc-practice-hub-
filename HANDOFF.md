# Handoff — UPSC EDGE private PDF upload foundation

## Completed in this phase
- Added `supabase/migrations/001_private_pdf_storage.sql`.
- Defined a private Storage bucket named `upsc-edge-private-pdfs` with a 25 MiB per-file limit and PDF MIME allowlist.
- Added a `public.test_documents` table for exam metadata and the two uploaded document paths.
- Enabled row-level security on metadata records.
- Added owner-scoped policies for metadata and Storage object access.
- Added `SUPABASE_SETUP.md` with setup steps, expected object paths and security guidance.

## Not yet operational
The app is still not connected to a live Supabase project. There is no sign-in UI, no actual cloud upload, no cross-device document listing, and no AI extraction yet. Do not claim PDFs are being saved until a real project is configured and the integration is tested.

## Required user setup
1. Create a Supabase project.
2. Enable email authentication and configure the GitHub Pages redirect URL.
3. Run `supabase/migrations/001_private_pdf_storage.sql` in the Supabase SQL Editor.
4. Provide the Project URL and publishable/anon key for frontend configuration. Never provide a service-role key, database password or secret key.

## Next code work after project setup
- Add Supabase client initialization using only the public Project URL and publishable/anon key.
- Add sign-in/sign-out and persistent session handling.
- Upload the question and solution PDFs to the private bucket under `<user-id>/<document-id>/...`.
- Insert a document metadata row only when both uploads succeed; implement cleanup/retry for partial failures.
- Add a user's document list and safe deletion flow.
- Verify access isolation with two separate accounts before enabling the feature.

## Existing product requirements retained
- Use the uploaded solution PDF as the primary source for correct answers and explanations.
- Flag uncertain answer-key matches for manual review.
- Do not include AIR, percentile or cohort averages in reports.
- Post-test reports should show overall counts, score, accuracy, subject-wise performance and four-section analysis for each question.

## Validation
- SQL and browser integration have not been run against a live Supabase project.
- Automated repository tests and Prettier checks have not been run in this environment.
