-- User feedback (see db/schema.sql). Signed-in users send it through the feedback Edge Function
-- (service role), which caps each user per hour. Row level security with no policy at all: no
-- visitor reads a message, only the service role (the function, and the owner's weekly read).
create table if not exists feedback (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  kind        text not null check (kind in ('bug', 'idea', 'content', 'other')),
  message     text not null check (char_length(message) between 3 and 2000),
  contact     text check (char_length(contact) <= 200),
  route       text check (char_length(route) <= 200),
  lang        text not null default 'en' check (lang in ('en', 'he')),
  user_id     uuid not null references auth.users on delete cascade,
  read_at     timestamptz
);
create index if not exists feedback_user_idx on feedback (user_id, created_at);
create index if not exists feedback_unread_idx on feedback (created_at) where read_at is null;

alter table feedback enable row level security;
