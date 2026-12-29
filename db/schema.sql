-- Leet-For-Berger runtime database (PostgreSQL 15+, Supabase). See docs/adr/0002-postgres-supabase.md.
--
-- Git stays the source of truth for content: this schema is filled by a sync job from
-- content/ and src/js/problems/ on every merge to main. Clients never write content tables.
-- Expects Supabase's auth schema (auth.users, auth.uid()).

create type difficulty as enum ('Easy', 'Medium', 'Hard');
create type recency as enum ('30d', '3m', '6m', 'older', 'reported');
create type problem_status as enum ('indexed', 'selected', 'authored', 'verified');
create type run_kind as enum ('run', 'submit');

-- ---------- Learning network ----------

create table topics (
  id        text primary key check (id ~ '^[a-z0-9-]+$'),
  title     text not null,
  tier      smallint not null check (tier between 0 and 9),
  position  smallint not null
);

create table topic_prereqs (
  topic_id   text not null references topics on delete cascade,
  prereq_id  text not null references topics on delete cascade,
  primary key (topic_id, prereq_id),
  check (topic_id <> prereq_id)
);

create table subtopics (
  topic_id  text not null references topics on delete cascade,
  id        text not null check (id ~ '^[a-z0-9-]+$'),
  position  smallint not null,
  primary key (topic_id, id)
);

-- ---------- Problem index (every known problem, authored or not) ----------

create table problems (
  slug             text primary key check (slug ~ '^[a-z0-9-]+$'),
  platform         text not null default 'leetcode',
  number           integer,
  title            text not null,
  difficulty       difficulty not null,
  rating           smallint not null check (rating between 1 and 10),
  topic_id         text not null,
  subtopic_id      text,
  url              text not null,
  equivalent_slug  text references problems,
  est_minutes      smallint not null check (est_minutes > 0),
  priority         real not null check (priority between 0 and 1),
  wave             smallint check (wave in (1, 2)),
  status           problem_status not null default 'indexed',
  ladder_step      smallint check (ladder_step >= 0),
  essential_order  smallint check (essential_order >= 0),
  foreign key (topic_id) references topics,
  -- MATCH SIMPLE: a null subtopic skips the check; a set one must exist under the topic.
  foreign key (topic_id, subtopic_id) references subtopics (topic_id, id),
  -- Same rules the build validator enforces (src/js/data/taxonomy.js).
  check (status = 'indexed' or wave is not null),
  check (status = 'indexed' or subtopic_id is not null),
  check (ladder_step is null or status <> 'indexed'),
  check (essential_order is null or wave is not null)
);
create index problems_topic_idx on problems (topic_id, subtopic_id);
create index problems_core_idx on problems (wave) where wave is not null;
-- One essential problem per subtopic.
create unique index problems_one_essential_per_subtopic on problems (topic_id, subtopic_id) where essential_order is not null;

create table problem_secondary_topics (
  problem_slug  text not null references problems on delete cascade,
  topic_id      text not null references topics,
  subtopic_id   text,
  primary key (problem_slug, topic_id),
  foreign key (topic_id, subtopic_id) references subtopics (topic_id, id)
);

create table lists (
  id     text primary key,
  title  text not null
);

create table list_problems (
  list_id       text not null references lists on delete cascade,
  problem_slug  text not null references problems on delete cascade,
  primary key (list_id, problem_slug)
);

create table companies (
  name         text primary key,
  is_israeli   boolean not null default false,
  israel_hub   boolean not null default false,
  oa_platform  text
);

create table company_problems (
  company       text not null references companies on delete cascade,
  problem_slug  text not null references problems on delete cascade,
  frequency     real not null check (frequency between 0 and 100),
  recency       recency not null,
  source_url    text,
  primary key (company, problem_slug),
  check (recency <> 'reported' or source_url is not null)
);
create index company_problems_problem_idx on company_problems (problem_slug);

create table families (
  id     text primary key check (id ~ '^[a-z0-9-]+$'),
  title  text not null
);

create table family_members (
  family_id     text not null references families on delete cascade,
  position      smallint not null check (position >= 0),
  problem_slug  text not null unique references problems on delete cascade,
  twist         text not null,
  primary key (family_id, position)
);

-- ---------- Authored content ----------

create table languages (
  id                      text primary key,
  label                   text not null,
  solution_file           text not null,
  executable_in_browser   boolean not null default false
);

create table problem_content (
  problem_slug     text primary key references problems on delete cascade,
  statement_html   text not null,
  constraints      text[] not null default '{}',
  hints            text[] not null default '{}',
  signature        jsonb not null,
  time_limit_ms    integer not null check (time_limit_ms > 0),
  content_version  text not null  -- git commit the row was synced from
);

-- Visible cases 1-5 are public; hidden cases 6-15 are readable only by the judge (service role).
create table test_cases (
  problem_slug  text not null references problem_content on delete cascade,
  position      smallint not null check (position between 1 and 15),
  visible       boolean not null,
  args          jsonb not null,
  expected      jsonb not null,
  primary key (problem_slug, position),
  check (visible = (position <= 5))
);

create table solutions (
  problem_slug  text not null references problem_content on delete cascade,
  language_id   text not null references languages,
  code          text not null,
  verified_at   timestamptz not null,  -- when CI last ran it against all 15 cases
  primary key (problem_slug, language_id)
);

-- ---------- Users and progress ----------

create table profiles (
  user_id             uuid primary key references auth.users on delete cascade,
  display_name        text check (display_name is null or char_length(display_name) between 2 and 24),  -- board nickname
  target_company      text references companies on delete set null,
  preferred_language  text references languages on delete set null,
  created_at          timestamptz not null default now()
);

-- Written only by the judge, so a client cannot claim a verdict it did not earn.
create table submissions (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references profiles on delete cascade,
  problem_slug  text not null references problem_content,
  language_id   text not null references languages,
  kind          run_kind not null,
  passed        smallint not null check (passed between 0 and 15),
  verdict       text not null,
  runtime_ms    integer,
  code          text not null,
  created_at    timestamptz not null default now()
);
create index submissions_user_idx on submissions (user_id, created_at desc);

-- Practice progress as the browser keeps it (state/progress.js), synced across a user's devices
-- (ADR 0006). Client-reported, so only the user can fake it, and only for themselves: nothing
-- shared or scored reads it. The judge-written tables below stay the trusted record.
create table user_state (
  user_id     uuid primary key references auth.users on delete cascade,
  state       jsonb not null,
  updated_at  timestamptz not null default now(),
  -- localStorage holds about 5 MB; a row is one user's whole practice history, capped well below.
  constraint user_state_size check (pg_column_size(state) < 2000000)
);

-- GitHub sync (ADR 0007): which GitHub App installation and repository a user syncs solutions to.
-- Written only by the github-sync Edge Function (service role) after it verified the installation
-- belongs to the user's GitHub account; the user may only read their own row.
create table github_links (
  user_id          uuid primary key references auth.users on delete cascade,
  installation_id  bigint not null,
  repo             text not null check (repo ~ '^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$'),
  auto_sync        boolean not null default true,
  updated_at       timestamptz not null default now()
);

-- Daily quiz results (leaderboard and synced quiz streak). Written only by the daily-quiz Edge
-- Function (service role), which scores the player's choices itself, so a client cannot post a
-- score it did not earn. Players read their own rows; the public board comes from the function.
create table quiz_daily_results (
  user_id       uuid not null references auth.users on delete cascade,
  day           date not null,
  correct       smallint not null check (correct between 0 and 5),
  total         smallint not null check (total between 1 and 5),
  ms            integer not null check (ms >= 0),
  answers       jsonb not null,
  submitted_at  timestamptz not null default now(),
  primary key (user_id, day)
);
create index quiz_daily_results_day_idx on quiz_daily_results (day);

-- Web Push reminders (ADR 0011). Settings and the send log are per user, subscriptions per device
-- (a phone and a laptop of the same user share the daily count). Written only by the push Edge
-- Function (service role); a user reads their own rows.
create table push_settings (
  user_id     uuid primary key references auth.users on delete cascade,
  hours       smallint[] not null default '{16,20}' check (cardinality(hours) <= 6),  -- local send hours
  off         text[] not null default '{}',                                            -- kinds never pushed
  time_zone   text not null default 'UTC' check (char_length(time_zone) between 1 and 64),
  lang        text not null default 'en' check (lang in ('en', 'he')),
  updated_at  timestamptz not null default now()
);

create table push_subscriptions (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users on delete cascade,
  endpoint    text not null unique check (char_length(endpoint) <= 1024),
  p256dh      text not null,
  auth        text not null,
  failures    smallint not null default 0,
  created_at  timestamptz not null default now()
);
create index push_subscriptions_user_idx on push_subscriptions (user_id);

-- The VAPID key pair, made by the push function on first use; only the service role reads it.
create table push_keys (
  id           smallint primary key check (id = 1),
  public_jwk   jsonb not null,
  private_jwk  jsonb not null,
  created_at   timestamptz not null default now()
);

-- One row per push sent: the primary key makes "at most one push per send hour" hold even if the
-- hourly job runs twice.
create table push_log (
  user_id  uuid not null references auth.users on delete cascade,
  day      date not null,
  hour     smallint not null check (hour between 0 and 23),
  kind     text not null,
  key      text not null,
  sent_at  timestamptz not null default now(),
  primary key (user_id, day, hour)
);

-- User feedback, from signed-in users only. Written only by the feedback Edge Function (service
-- role), which caps each user per hour; read only by the owner (service role). No policy at all: no
-- visitor, not even the sender, reads a message back. Deleting an account deletes its feedback.
-- `read_at` is set by the weekly read.
create table feedback (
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
create index feedback_user_idx on feedback (user_id, created_at);
create index feedback_unread_idx on feedback (created_at) where read_at is null;

-- AI mentor usage (ADR 0013): one row per answered reply, written only by mentor_settle (the
-- mentor Edge Function, service role). No message, code or reply is stored. No policy: only the
-- service role reads it.
create table mentor_usage (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  user_id     uuid not null references auth.users on delete cascade,
  provider    text not null check (provider in ('workers-ai', 'groq')),
  tokens      integer check (tokens >= 0)
);
create index mentor_usage_user_idx on mentor_usage (user_id, created_at);
create index mentor_usage_day_idx on mentor_usage (created_at);

-- AI mentor quota (ADR 0013 amendment 2): replies and tokens per user per UTC day, and per day
-- for everyone together (scope 'all'). Moved only by mentor_reserve and mentor_settle below, one
-- atomic statement per counter, so parallel requests cannot pass a cap. No policy: service role.
create table mentor_quota (
  scope    text not null,
  day      date not null,
  replies  integer not null default 0 check (replies >= 0),
  tokens   integer not null default 0 check (tokens >= 0),
  primary key (scope, day)
);
-- The AI mentor's off switch: enabled = false stops every AI reply at once. No policy.
create table mentor_settings (
  id       boolean primary key default true check (id),
  enabled  boolean not null default true
);
insert into mentor_settings (id) values (true);

create table solves (
  user_id            uuid not null references profiles on delete cascade,
  problem_slug       text not null references problem_content,
  first_accepted_at  timestamptz,
  assisted           boolean not null default false,  -- the solution was revealed
  primary key (user_id, problem_slug)
);

-- ---------- Row level security ----------

alter table topics enable row level security;
alter table topic_prereqs enable row level security;
alter table subtopics enable row level security;
alter table problems enable row level security;
alter table problem_secondary_topics enable row level security;
alter table lists enable row level security;
alter table list_problems enable row level security;
alter table companies enable row level security;
alter table company_problems enable row level security;
alter table families enable row level security;
alter table family_members enable row level security;
alter table languages enable row level security;
alter table problem_content enable row level security;
alter table test_cases enable row level security;
alter table solutions enable row level security;
alter table profiles enable row level security;
alter table submissions enable row level security;
alter table solves enable row level security;
alter table user_state enable row level security;
alter table github_links enable row level security;
alter table quiz_daily_results enable row level security;
alter table push_settings enable row level security;
alter table push_subscriptions enable row level security;
alter table push_log enable row level security;
alter table push_keys enable row level security;  -- no policy: service role only
alter table feedback enable row level security;   -- no policy: service role only
alter table mentor_usage enable row level security;  -- no policy: service role only
alter table mentor_quota enable row level security;  -- no policy: service role only
alter table mentor_settings enable row level security;  -- no policy: service role only

-- Catalog and content are public to read; only the sync job (service role) writes them.
create policy read_all on topics for select using (true);
create policy read_all on topic_prereqs for select using (true);
create policy read_all on subtopics for select using (true);
create policy read_all on problems for select using (true);
create policy read_all on problem_secondary_topics for select using (true);
create policy read_all on lists for select using (true);
create policy read_all on list_problems for select using (true);
create policy read_all on companies for select using (true);
create policy read_all on company_problems for select using (true);
create policy read_all on families for select using (true);
create policy read_all on family_members for select using (true);
create policy read_all on languages for select using (true);
create policy read_all on problem_content for select using (true);

-- Hidden cases and solutions have no client policy: invisible to anon and authenticated roles.
create policy read_visible on test_cases for select using (visible);

-- Users see and edit only their own rows; submissions and solves are written by the judge.
create policy own_profile on profiles for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_submissions on submissions for select using (user_id = auth.uid());
create policy own_solves on solves for select using (user_id = auth.uid());
create policy own_state on user_state for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_github_link on github_links for select using (user_id = auth.uid());
create policy own_read on quiz_daily_results for select using (user_id = auth.uid());
create policy own_read on push_settings for select using (user_id = auth.uid());
create policy own_read on push_subscriptions for select using (user_id = auth.uid());
create policy own_read on push_log for select using (user_id = auth.uid());

-- "Reveal Solution": the only client path to a solution. Marks the problem assisted, then returns
-- the code. security definer so it can read the solutions table that clients cannot.
create function reveal_solution(p_slug text, p_language text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
begin
  if auth.uid() is null then
    raise exception 'sign in to reveal a solution';
  end if;
  select code into v_code from solutions where problem_slug = p_slug and language_id = p_language;
  if v_code is null then
    raise exception 'no % solution for %', p_language, p_slug;
  end if;
  insert into solves (user_id, problem_slug, assisted)
  values (auth.uid(), p_slug, true)
  on conflict (user_id, problem_slug) do update set assisted = true;
  return v_code;
end;
$$;
revoke all on function reveal_solution(text, text) from public;

-- AI mentor quota functions (deploy/supabase/migrations/20261208_mentor_quota.sql, which also
-- grants them to Supabase's service_role). Nobody else may run them.
-- Reserves one reply and p_tokens tokens for p_user on p_day. Answers 'ok' (with the replies left
-- today), 'user-limit', 'global-limit', 'disabled' or 'banned'. Each counter moves in a single
-- INSERT ... ON CONFLICT DO UPDATE ... WHERE, which locks the row, so parallel calls cannot both
-- take the last reply. The user's row is taken first and given back if everyone's is full.
create or replace function mentor_reserve(
  p_user uuid, p_day date, p_tokens integer,
  p_user_replies integer, p_user_tokens integer, p_all_replies integer, p_all_tokens integer)
returns table (status text, remaining integer)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user integer;
  v_all integer;
begin
  if p_tokens is null or p_tokens < 0 then raise exception 'mentor_reserve: bad token count'; end if;
  if not coalesce((select s.enabled from mentor_settings s where s.id), true) then
    return query select 'disabled'::text, null::integer; return;
  end if;
  -- A ban in Supabase Auth does not end a session that is already signed in (its token lives up
  -- to an hour), so it is checked here too.
  if exists (select 1 from auth.users u where u.id = p_user and u.banned_until is not null and u.banned_until > now()) then
    return query select 'banned'::text, null::integer; return;
  end if;

  insert into mentor_quota as q (scope, day, replies, tokens)
  select p_user::text, p_day, 1, p_tokens
   where p_tokens <= p_user_tokens and p_user_replies >= 1
  on conflict (scope, day) do update
    set replies = q.replies + 1, tokens = q.tokens + excluded.tokens
    where q.replies < p_user_replies and q.tokens + excluded.tokens <= p_user_tokens
  returning q.replies into v_user;
  if v_user is null then
    return query select 'user-limit'::text, 0; return;
  end if;

  insert into mentor_quota as q (scope, day, replies, tokens)
  select 'all', p_day, 1, p_tokens
   where p_tokens <= p_all_tokens and p_all_replies >= 1
  on conflict (scope, day) do update
    set replies = q.replies + 1, tokens = q.tokens + excluded.tokens
    where q.replies < p_all_replies and q.tokens + excluded.tokens <= p_all_tokens
  returning q.replies into v_all;
  if v_all is null then
    update mentor_quota set replies = replies - 1, tokens = greatest(0, tokens - p_tokens)
     where scope = p_user::text and day = p_day;
    return query select 'global-limit'::text, null::integer; return;
  end if;

  return query select 'ok'::text, greatest(0, p_user_replies - v_user);
end;
$$;

-- Settles a reservation. p_provider null: no model was billed (every provider refused before
-- answering), so the reply and its tokens are given back. Otherwise the reservation stays, its
-- token estimate is replaced by p_used, and one usage row is written.
create or replace function mentor_settle(
  p_user uuid, p_day date, p_reserved integer, p_used integer, p_provider text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_provider is null then
    update mentor_quota set replies = greatest(0, replies - 1), tokens = greatest(0, tokens - p_reserved)
     where scope in (p_user::text, 'all') and day = p_day;
    return;
  end if;
  update mentor_quota set tokens = greatest(0, tokens + p_used - p_reserved)
   where scope in (p_user::text, 'all') and day = p_day;
  insert into mentor_usage (user_id, provider, tokens) values (p_user, p_provider, greatest(0, p_used));
end;
$$;

revoke all on function mentor_reserve(uuid, date, integer, integer, integer, integer, integer) from public, anon, authenticated;
revoke all on function mentor_settle(uuid, date, integer, integer, text) from public, anon, authenticated;
