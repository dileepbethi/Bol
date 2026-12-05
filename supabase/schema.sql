-- Run once in Supabase -> SQL Editor. Safe to re-run.
create table if not exists public.memories (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text default '',
  transcript text default '',
  description text not null default '',
  category text default 'General Notes',
  meal_type text default '',
  amount numeric,
  event_date text default '',
  event_time text default '',
  recorded_at timestamptz default now(),
  language text default 'en-IN',
  completed boolean default false,
  priority text default 'medium',
  needs_review boolean default false,
  pinned boolean default false,
  archived boolean default false,
  trashed boolean default false,
  color text default 'default',
  collaborators jsonb default '[]'::jsonb,
  primary key (user_id, id)
);
alter table public.memories enable row level security;
drop policy if exists memories_select on public.memories;
drop policy if exists memories_insert on public.memories;
drop policy if exists memories_update on public.memories;
drop policy if exists memories_delete on public.memories;
create policy memories_select on public.memories for select using (auth.uid() = user_id);
create policy memories_insert on public.memories for insert with check (auth.uid() = user_id);
create policy memories_update on public.memories for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy memories_delete on public.memories for delete using (auth.uid() = user_id);
create index if not exists memories_user_time on public.memories (user_id, recorded_at desc);
