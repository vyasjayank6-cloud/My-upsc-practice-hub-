# Supabase setup — UPSC EDGE private PDF uploads

This repository is a static GitHub Pages application. A Supabase project is required for authenticated cloud storage. This setup intentionally does not contain credentials.

## What this phase provides

- A private Storage bucket named `upsc-edge-private-pdfs`.
- A `public.test_documents` table for test metadata and the two PDF object paths.
- Row-level security (RLS) policies that restrict metadata and file access to the signed-in owner.
- A 25 MiB per-file limit and PDF MIME-type allowlist.

## Before enabling uploads

1. Create a Supabase project at https://supabase.com/dashboard.
2. Choose a project name such as `upsc-edge` and a region suitable for your location.
3. In **Project Settings → API**, copy the **Project URL** and the **publishable/anon key**.
4. Do not share or put the service-role key, database password, or any secret key in GitHub or in the browser.
5. In **Authentication → Providers**, enable email sign-in. For a first personal setup, email/password is sufficient. Configure the allowed redirect URLs for your GitHub Pages site.
6. Open **SQL Editor**, paste and run `supabase/migrations/001_private_pdf_storage.sql`.
7. Confirm that the Storage bucket `upsc-edge-private-pdfs` exists and is marked **Private**.

## Expected object paths

The client will upload files to paths in this form:

```
<auth-user-uuid>/<document-uuid>/question-paper.pdf
<auth-user-uuid>/<document-uuid>/solution.pdf
```

The first folder is checked against the authenticated user ID by Storage policies. Never use public URLs for these documents; retrieve them only through authenticated access or short-lived signed URLs.

## Remaining integration work

This migration is the database/security foundation, not a finished upload feature. The next code change must:

- Add Supabase client configuration using only the Project URL and publishable/anon key.
- Add sign-in/sign-out and session handling.
- Upload both PDFs to the private bucket with progress/error handling.
- Insert the metadata row only after both uploads succeed; if one upload or the insert fails, clean up any already-uploaded object or offer a safe retry.
- List and delete only the signed-in user's document records and files.
- Keep all AI-provider secrets and service-role credentials server-side.

Do not mark cloud upload as operational until it has been configured and tested against a real Supabase project with two different user accounts.
