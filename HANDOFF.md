# Handoff — UPSC EDGE Supabase browser integration

## Implemented on this branch
- Added `supabase-config.js` with the Project URL and publishable key only.
- Added `supabase-app.js` for email/password sign-up, sign-in, sign-out, private paired-PDF upload, metadata persistence, per-user listing, signed download links and deletion.
- Updated `upload.html` to use the Supabase integration.
- Uploads use user-scoped object paths. If the second upload or metadata insert fails, already-uploaded objects are cleaned up.

## Limitations and required validation
- AI extraction, question review, test generation and performance reports are not implemented by this phase.
- Browser integration has not yet been tested against the live project; automated tests and Prettier checks have not been run in this environment.
- GitHub Pages will not serve these changes until the PR is reviewed/merged and deployed.
- Add this exact redirect URL in Supabase Authentication → URL Configuration → Redirect URLs: `https://vyasjayank6-cloud.github.io/upsc-edge/upload.html`.
- The app loads Supabase JS v2 from esm.sh, so the browser needs internet access.

## Security
- The publishable key in `supabase-config.js` is intended for browser use. RLS and private Storage policies are required.
- Never commit service-role/secret keys, database passwords or AI-provider secrets.
- The SQL migration must be applied to the same Mumbai project configured in `supabase-config.js`.

## Next steps
1. Review and merge this PR into `feat/upsc-edge-dashboard`.
2. Verify the Auth redirect allowlist.
3. Deploy the dashboard branch to GitHub Pages.
4. Test account creation, email confirmation, sign-in, upload, listing, signed downloads and deletion.
5. Test isolation with a second account before relying on the storage.

## Product requirements retained
- Uploaded solution PDF remains the primary source for answers and explanations in the later extraction workflow.
- Ambiguous or missing answer matches must be flagged for manual review.
- No AIR, percentile or cohort averages in personal performance reports.
