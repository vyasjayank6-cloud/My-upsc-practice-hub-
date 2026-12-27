-- UPSC EDGE: allow the trusted Edge Function service client to access
-- document metadata and extraction rows. The function independently verifies
-- auth.getUser() and filters every document by the caller's user_id before use.
-- Do not grant these privileges to anon or authenticated; browser access remains
-- governed by the existing user-scoped RLS policies.

grant usage on schema public to service_role;

grant select, insert, update, delete
  on table public.test_documents, public.test_extractions
  to service_role;

notify pgrst, 'reload schema';
