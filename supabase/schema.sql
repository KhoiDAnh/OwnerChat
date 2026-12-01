-- Modern Owner Chat - Supabase Postgres Schema & Storage Setup
-- Run this script in your Supabase Project > SQL Editor

create extension if not exists pgcrypto;

-- 1. Conversations table (one conversation per visitor session with the website owner)
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  visitor_session_id uuid not null unique,
  visitor_name text not null check (char_length(trim(visitor_name)) between 1 and 40),
  visitor_nickname text not null check (char_length(trim(visitor_nickname)) between 1 and 40),
  visitor_avatar_url text,
  owner_nickname text not null default 'Website Owner' check (char_length(trim(owner_nickname)) between 1 and 40),
  owner_avatar_url text,
  font_size integer not null default 14 check (font_size between 11 and 24),
  font_family text not null default 'Open-Sans',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Messages table
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_role text not null check (sender_role in ('visitor', 'owner', 'system')),
  sender_name text not null,
  content text not null check (char_length(trim(content)) >= 1),
  message_type text not null default 'text' check (message_type in ('text', 'emoji', 'system')),
  is_pinned boolean not null default false,
  pinned_at timestamptz,
  pinned_by text,
  created_at timestamptz not null default now()
);

-- 3. Shared Notes table (strictly 60 characters max per note)
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  author_role text not null check (author_role in ('visitor', 'owner')),
  author_name text not null,
  content text not null check (char_length(content) between 1 and 60),
  updated_at timestamptz not null default now(),
  constraint notes_conversation_role_unique unique (conversation_id, author_role)
);

-- Performance Indexes
create index if not exists idx_conversations_updated_at
  on public.conversations (updated_at desc);

create index if not exists idx_messages_conversation_created
  on public.messages (conversation_id, created_at asc);

create index if not exists idx_messages_pinned_partial
  on public.messages (conversation_id, pinned_at desc)
  where is_pinned = true;

create index if not exists idx_messages_fts
  on public.messages using gin (to_tsvector('simple', content));

create index if not exists idx_notes_conversation
  on public.notes (conversation_id, updated_at desc);

-- Automatically bump conversations.updated_at when a message or note changes
create or replace function public.touch_conversation_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  update public.conversations
  set updated_at = now()
  where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists trg_messages_touch_conversation on public.messages;
create trigger trg_messages_touch_conversation
  after insert or update on public.messages
  for each row execute function public.touch_conversation_updated_at();

drop trigger if exists trg_notes_touch_conversation on public.notes;
create trigger trg_notes_touch_conversation
  after insert or update on public.notes
  for each row execute function public.touch_conversation_updated_at();

-- Enable Row Level Security (RLS) on all exposed tables
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.notes enable row level security;

-- Note: Your NestJS backend uses the Supabase Secret / Service Key so it handles authorization cleanly.
-- If you also query directly from a public client, add scoped policies below instead of opening all rows.
-- Example restricted policies for backend/service access (service/secret key bypasses RLS automatically).

-- Storage bucket for user & owner self-uploaded avatars
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

-- Public read access for uploaded avatar images
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and policyname = 'Public read avatars'
  ) then
    create policy "Public read avatars"
      on storage.objects for select
      to anon, authenticated
      using (bucket_id = 'avatars');
  end if;
end $$;
