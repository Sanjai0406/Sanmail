-- ============================================================================
--  SANMAIL — Supabase schema
--  Run once in the Supabase SQL editor (or `supabase db push`).
--  Every table is owned by a user and protected by row-level security.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ── Identity ────────────────────────────────────────────────────────────────
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  plan text not null default 'free' check (plan in ('free','pro','business')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz
);

create table if not exists public.user_profiles (
  user_id uuid primary key references public.users(id) on delete cascade,
  avatar_url text,
  job_title text,
  organisation text,
  phone text,
  locale text not null default 'en-IN',
  timezone text not null default 'Asia/Kolkata',
  updated_at timestamptz not null default now()
);

create table if not exists public.user_settings (
  user_id uuid primary key references public.users(id) on delete cascade,
  theme text not null default 'light' check (theme in ('light','dark')),
  auto_read_receipts text not null default 'auto' check (auto_read_receipts in ('auto','ask','never')),
  open_tracking_default boolean not null default true,
  read_receipt_default boolean not null default true,
  undo_seconds int not null default 8,
  working_hours jsonb not null default '{"start":"09:30","end":"18:30","timezone":"Asia/Kolkata"}',
  out_of_office jsonb not null default '{"enabled":false,"message":""}',
  language text not null default 'en',
  updated_at timestamptz not null default now()
);

-- ── Mailboxes ───────────────────────────────────────────────────────────────
create table if not exists public.email_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  address text not null,
  label text not null,
  provider text not null check (provider in ('sanmail','gmail','microsoft','smtp','imap')),
  status text not null default 'needs_setup' check (status in ('connected','needs_setup','error')),
  is_primary boolean not null default false,
  -- credentials live in Supabase Vault / provider secrets, never in this table
  oauth_ref text,
  smtp_host text,
  imap_host text,
  created_at timestamptz not null default now(),
  unique (user_id, address)
);

-- ── Threads & messages ──────────────────────────────────────────────────────
create table if not exists public.email_threads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  subject text not null,
  last_message_at timestamptz not null default now(),
  message_count int not null default 0,
  is_pinned boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.emails (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  account_id uuid references public.email_accounts(id) on delete set null,
  thread_id uuid references public.email_threads(id) on delete cascade,
  direction text not null check (direction in ('inbound','outbound')),
  from_address text not null,
  from_name text,
  subject text not null default '',
  body_html text,
  body_text text,
  snippet text,
  status text not null default 'draft'
    check (status in ('draft','sending','sent','delivered','opened','read','replied','failed','bounced')),
  folder text not null default 'inbox'
    check (folder in ('inbox','sent','drafts','archive','spam','trash','snoozed')),
  tab text not null default 'primary' check (tab in ('primary','promotions','social','updates')),
  ai_category text,
  is_read boolean not null default false,
  is_starred boolean not null default false,
  is_important boolean not null default false,
  is_pinned boolean not null default false,
  peer_sanmail boolean not null default false,
  tracking_enabled boolean not null default false,
  read_receipt_requested boolean not null default false,
  tracking_id uuid unique default gen_random_uuid(),
  in_reply_to uuid references public.emails(id) on delete set null,
  provider_message_id text,
  ai_meta jsonb,
  scheduled_at timestamptz,
  snoozed_until timestamptz,
  received_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.email_recipients (
  id uuid primary key default gen_random_uuid(),
  email_id uuid not null references public.emails(id) on delete cascade,
  address text not null,
  name text,
  kind text not null check (kind in ('to','cc','bcc')),
  on_sanmail boolean not null default false,
  status text,
  delivered_at timestamptz,
  opened_at timestamptz,
  read_at timestamptz
);

create table if not exists public.email_attachments (
  id uuid primary key default gen_random_uuid(),
  email_id uuid not null references public.emails(id) on delete cascade,
  owner_id uuid not null references public.users(id) on delete cascade,
  file_name text not null,
  mime_type text,
  size_bytes bigint not null check (size_bytes >= 0),
  storage_path text not null,
  scan_status text not null default 'pending' check (scan_status in ('pending','clean','infected','skipped')),
  created_at timestamptz not null default now()
);

create table if not exists public.email_labels (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  colour text not null default '#2563eb',
  unique (owner_id, name)
);

create table if not exists public.email_label_links (
  email_id uuid not null references public.emails(id) on delete cascade,
  label_id uuid not null references public.email_labels(id) on delete cascade,
  primary key (email_id, label_id)
);

create table if not exists public.email_folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  parent_id uuid references public.email_folders(id) on delete cascade,
  unique (owner_id, name)
);

-- ── Tracking (the USP) ──────────────────────────────────────────────────────
create table if not exists public.email_tracking_events (
  id uuid primary key default gen_random_uuid(),
  email_id uuid references public.emails(id) on delete cascade,
  tracking_id uuid,
  event_type text not null
    check (event_type in ('sent','delivered','opened','read','replied','failed','bounced','clicked')),
  confidence text not null default 'confirmed' check (confidence in ('confirmed','estimated','none')),
  source text not null default 'provider' check (source in ('sanmail','provider','pixel','manual')),
  recipient_address text,
  detail text,
  target_url text,
  user_agent text,
  ip_hash text,
  occurred_at timestamptz not null default now()
);

create table if not exists public.read_receipts (
  id uuid primary key default gen_random_uuid(),
  email_id uuid not null references public.emails(id) on delete cascade,
  reader_id uuid references public.users(id) on delete set null,
  reader_address text not null,
  requested boolean not null default true,
  confirmed_at timestamptz,
  device text,
  created_at timestamptz not null default now()
);

-- ── Contacts ────────────────────────────────────────────────────────────────
create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  email text not null,
  organisation text,
  job_title text,
  phone text,
  notes text,
  groups text[] not null default '{}',
  is_favorite boolean not null default false,
  interaction_count int not null default 0,
  last_contacted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (owner_id, email)
);

-- ── Productivity ────────────────────────────────────────────────────────────
create table if not exists public.email_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  category text,
  subject text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.email_signatures (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  name text not null,
  html text not null,
  is_default boolean not null default false
);

create table if not exists public.scheduled_emails (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  draft_email_id uuid references public.emails(id) on delete cascade,
  send_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending','sent','cancelled','failed')),
  created_at timestamptz not null default now()
);

create table if not exists public.follow_up_tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  email_id uuid not null references public.emails(id) on delete cascade,
  recipient_address text not null,
  due_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending','drafted','sent','answered','dismissed')),
  note text,
  created_at timestamptz not null default now()
);

-- ── AI ──────────────────────────────────────────────────────────────────────
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  title text,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant','system')),
  content text not null,
  actions jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.ai_generated_drafts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  email_id uuid references public.emails(id) on delete set null,
  task text not null,
  prompt text,
  content text not null,
  accepted boolean not null default false,
  created_at timestamptz not null default now()
);

-- ── Notifications ───────────────────────────────────────────────────────────
create table if not exists public.notification_preferences (
  user_id uuid primary key references public.users(id) on delete cascade,
  incoming boolean not null default true,
  delivered boolean not null default true,
  opened boolean not null default true,
  read boolean not null default true,
  replies boolean not null default true,
  follow_ups boolean not null default true,
  ai_summary boolean not null default true,
  do_not_disturb boolean not null default false
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.users(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  email_id uuid references public.emails(id) on delete set null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ── Audit ───────────────────────────────────────────────────────────────────
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.users(id) on delete set null,
  action text not null,
  object_type text,
  object_id uuid,
  metadata jsonb,
  ip_hash text,
  created_at timestamptz not null default now()
);

-- ── Indexes ─────────────────────────────────────────────────────────────────
create index if not exists emails_owner_folder_idx on public.emails (owner_id, folder, created_at desc);
create index if not exists emails_owner_status_idx on public.emails (owner_id, status);
create index if not exists emails_thread_idx on public.emails (thread_id, created_at);
create index if not exists emails_tracking_idx on public.emails (tracking_id);
create index if not exists emails_fts_idx on public.emails using gin (to_tsvector('english', coalesce(subject,'') || ' ' || coalesce(body_text,'')));
create index if not exists tracking_events_email_idx on public.email_tracking_events (email_id, occurred_at desc);
create index if not exists tracking_events_tracking_idx on public.email_tracking_events (tracking_id, occurred_at desc);
create index if not exists recipients_email_idx on public.email_recipients (email_id);
create index if not exists contacts_owner_idx on public.contacts (owner_id, lower(email));
create index if not exists notifications_owner_idx on public.notifications (owner_id, is_read, created_at desc);
create index if not exists followups_owner_idx on public.follow_up_tasks (owner_id, status, due_at);
create index if not exists attachments_email_idx on public.email_attachments (email_id);
create index if not exists audit_owner_idx on public.audit_logs (owner_id, created_at desc);

-- ── Row-level security ──────────────────────────────────────────────────────
alter table public.users enable row level security;
alter table public.user_profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.email_accounts enable row level security;
alter table public.email_threads enable row level security;
alter table public.emails enable row level security;
alter table public.email_recipients enable row level security;
alter table public.email_attachments enable row level security;
alter table public.email_labels enable row level security;
alter table public.email_label_links enable row level security;
alter table public.email_folders enable row level security;
alter table public.email_tracking_events enable row level security;
alter table public.read_receipts enable row level security;
alter table public.contacts enable row level security;
alter table public.email_templates enable row level security;
alter table public.email_signatures enable row level security;
alter table public.scheduled_emails enable row level security;
alter table public.follow_up_tasks enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_generated_drafts enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- Owners read and write only their own rows.
do $$
declare t text;
begin
  foreach t in array array[
    'user_profiles','user_settings','email_accounts','email_threads','emails',
    'email_attachments','email_labels','email_folders','contacts','email_templates',
    'email_signatures','scheduled_emails','follow_up_tasks','ai_conversations',
    'ai_generated_drafts','notifications','audit_logs'
  ] loop
    execute format('drop policy if exists %I_owner on public.%I', t, t);
    execute format(
      'create policy %I_owner on public.%I for all using (owner_id = auth.uid()) with check (owner_id = auth.uid())',
      t, t);
  end loop;
end $$;

-- Tables keyed by user_id instead of owner_id
drop policy if exists users_self on public.users;
create policy users_self on public.users for all
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists notification_preferences_self on public.notification_preferences;
create policy notification_preferences_self on public.notification_preferences for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Child tables inherit ownership through their parent email/thread.
drop policy if exists email_recipients_owner on public.email_recipients;
create policy email_recipients_owner on public.email_recipients for all
  using (exists (select 1 from public.emails e where e.id = email_id and e.owner_id = auth.uid()))
  with check (exists (select 1 from public.emails e where e.id = email_id and e.owner_id = auth.uid()));

drop policy if exists tracking_events_owner on public.email_tracking_events;
create policy tracking_events_owner on public.email_tracking_events for select
  using (exists (select 1 from public.emails e where e.id = email_id and e.owner_id = auth.uid()));

drop policy if exists read_receipts_owner on public.read_receipts;
create policy read_receipts_owner on public.read_receipts for all
  using (exists (select 1 from public.emails e where e.id = email_id and e.owner_id = auth.uid()))
  with check (exists (select 1 from public.emails e where e.id = email_id and e.owner_id = auth.uid()));

drop policy if exists label_links_owner on public.email_label_links;
create policy label_links_owner on public.email_label_links for all
  using (exists (select 1 from public.emails e where e.id = email_id and e.owner_id = auth.uid()))
  with check (exists (select 1 from public.emails e where e.id = email_id and e.owner_id = auth.uid()));

drop policy if exists ai_messages_owner on public.ai_messages;
create policy ai_messages_owner on public.ai_messages for all
  using (exists (select 1 from public.ai_conversations c where c.id = conversation_id and c.owner_id = auth.uid()))
  with check (exists (select 1 from public.ai_conversations c where c.id = conversation_id and c.owner_id = auth.uid()));

-- ── Triggers ────────────────────────────────────────────────────────────────
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists emails_touch on public.emails;
create trigger emails_touch before update on public.emails
  for each row execute function public.touch_updated_at();

-- Keep the thread counter honest.
create or replace function public.bump_thread() returns trigger language plpgsql as $$
begin
  update public.email_threads
     set last_message_at = new.created_at,
         message_count = message_count + 1
   where id = new.thread_id;
  return new;
end $$;

drop trigger if exists emails_bump_thread on public.emails;
create trigger emails_bump_thread after insert on public.emails
  for each row when (new.thread_id is not null) execute function public.bump_thread();

-- Mirror auth.users into public.users on signup.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer as $$
begin
  insert into public.users (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)))
  on conflict (id) do nothing;
  insert into public.user_settings (user_id) values (new.id) on conflict do nothing;
  insert into public.notification_preferences (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Storage ─────────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public) values ('attachments', 'attachments', false)
  on conflict (id) do nothing;

drop policy if exists attachments_owner_read on storage.objects;
create policy attachments_owner_read on storage.objects for select
  using (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists attachments_owner_write on storage.objects;
create policy attachments_owner_write on storage.objects for insert
  with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = auth.uid()::text);
