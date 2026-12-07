-- AI mentor usage (see db/schema.sql, ADR 0013). One row per answered reply, written only by the
-- mentor Edge Function (service role), which caps each user and everyone per UTC day. No message,
-- code or reply is stored. Row level security with no policy: only the service role reads it.
create table if not exists mentor_usage (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  user_id     uuid not null references auth.users on delete cascade,
  provider    text not null check (provider in ('workers-ai', 'groq'))
);
create index if not exists mentor_usage_user_idx on mentor_usage (user_id, created_at);
create index if not exists mentor_usage_day_idx on mentor_usage (created_at);

alter table mentor_usage enable row level security;
