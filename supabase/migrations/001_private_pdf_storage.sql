-- UPSC EDGE: private document storage and test metadata
-- Run in the Supabase SQL Editor after creating a Supabase project.
-- All records and files are scoped to the authenticated user.

create table if not exists public.test_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exam text not null,
  exam_year integer,
  subject text not null,
  test_title text not null,
  notes text,
  question_pdf_path text not null,
  question_pdf_name text not null,
  question_pdf_size bigint not null check (question_pdf_size > 0),
  solution_pdf_path text not null,
  solution_pdf_name text not null,
  solution_pdf_size bigint not null check (solution_pdf_size > 0),
  status text not null default 'uploaded'
    check (status in ('uploaded', 'queued', 'processing', 'review_required', 'ready', 'failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint question_path_owned_by_user check (split_part(question_pdf_path, '/', 1) = user_id::text),
  constraint solution_path_owned_by_user check (split_part(solution_pdf_path, '/', 1) = user_id::text)
);

create index if not exists test_documents_user_created_idx
  on public.test_documents (user_id, created_at desc);

alter table public.test_documents enable row level security;

drop policy if exists "Users can read their own test documents" on public.test_documents;
create policy "Users can read their own test documents"
  on public.test_documents for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own test documents" on public.test_documents;
create policy "Users can create their own test documents"
  on public.test_documents for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own test documents" on public.test_documents;
create policy "Users can update their own test documents"
  on public.test_documents for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own test documents" on public.test_documents;
create policy "Users can delete their own test documents"
  on public.test_documents for delete
  to authenticated
  using (auth.uid() = user_id);

-- Private bucket: no public read access. The browser uploads only under
-- <authenticated-user-id>/<document-id>/<filename>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'upsc-edge-private-pdfs',
  'upsc-edge-private-pdfs',
  false,
  26214400,
  array['application/pdf']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 26214400,
  allowed_mime_types = array['application/pdf'];

drop policy if exists "Users can upload their own UPSC EDGE PDFs" on storage.objects;
create policy "Users can upload their own UPSC EDGE PDFs"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'upsc-edge-private-pdfs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can read their own UPSC EDGE PDFs" on storage.objects;
create policy "Users can read their own UPSC EDGE PDFs"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'upsc-edge-private-pdfs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete their own UPSC EDGE PDFs" on storage.objects;
create policy "Users can delete their own UPSC EDGE PDFs"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'upsc-edge-private-pdfs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
