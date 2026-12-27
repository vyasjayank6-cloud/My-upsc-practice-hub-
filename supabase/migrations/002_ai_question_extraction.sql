-- UPSC EDGE: persisted AI extraction results.
create table if not exists public.test_extractions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.test_documents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  questions jsonb not null default '[]'::jsonb,
  extraction_status text not null default 'review_required'
    check (extraction_status in ('review_required', 'approved', 'failed')),
  model text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (document_id)
);
create index if not exists test_extractions_user_idx
  on public.test_extractions(user_id, created_at desc);
alter table public.test_extractions enable row level security;
grant select, insert, update, delete on public.test_extractions to authenticated;
drop policy if exists "Users can read own extractions" on public.test_extractions;
create policy "Users can read own extractions" on public.test_extractions
  for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users can insert own extractions" on public.test_extractions;
create policy "Users can insert own extractions" on public.test_extractions
  for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users can update own extractions" on public.test_extractions;
create policy "Users can update own extractions" on public.test_extractions
  for update to authenticated using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
drop policy if exists "Users can delete own extractions" on public.test_extractions;
create policy "Users can delete own extractions" on public.test_extractions
  for delete to authenticated using (auth.uid() = user_id);
