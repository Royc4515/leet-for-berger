-- AI mentor quota (see db/schema.sql, ADR 0013 amendment 2, 2026-12-08). Replaces "count the
-- usage rows, ask the model, then insert a row", which a burst of parallel requests slipped past
-- (400 parallel requests from one account got 400 replies), and which never counted a reply the
-- guard emptied. Now the mentor function reserves a reply and its estimated tokens before it asks
-- a model, in one atomic statement per counter, and settles the real token count afterwards.
--
-- mentor_quota: one row per user per UTC day, and one row 'all' per day for everyone together.
-- mentor_settings: one row; set enabled = false to stop every AI reply at once (the panel falls
-- back to the prepared hints). Both have row level security and no policy: only the service role.
-- The two functions run as their owner and are executable by the service role only.
--
-- Run after 20261207_mentor_usage.sql. Safe to run twice.

create table if not exists mentor_quota (
  scope    text not null,               -- a user id, or 'all' for everyone together
  day      date not null,               -- UTC day
  replies  integer not null default 0 check (replies >= 0),
  tokens   integer not null default 0 check (tokens >= 0),
  primary key (scope, day)
);
alter table mentor_quota enable row level security;

create table if not exists mentor_settings (
  id       boolean primary key default true check (id),
  enabled  boolean not null default true
);
insert into mentor_settings (id) values (true) on conflict (id) do nothing;
alter table mentor_settings enable row level security;

-- Tokens of the reply that was answered (provider-reported when available), for the usage query.
alter table mentor_usage add column if not exists tokens integer check (tokens >= 0);

-- Reserves one reply and p_tokens tokens for p_user on p_day. Answers 'ok' (with the replies left
-- today), 'user-limit', 'global-limit', 'disabled' or 'banned'. Each counter moves in a single
-- INSERT ... ON CONFLICT DO UPDATE ... WHERE, which locks the row, so parallel calls cannot both
-- take the last reply. The user's row is taken first and given back if everyone's is full.
create or replace function public.mentor_reserve(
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
create or replace function public.mentor_settle(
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

revoke all on function public.mentor_reserve(uuid, date, integer, integer, integer, integer, integer) from public, anon, authenticated;
revoke all on function public.mentor_settle(uuid, date, integer, integer, text) from public, anon, authenticated;
grant execute on function public.mentor_reserve(uuid, date, integer, integer, integer, integer, integer) to service_role;
grant execute on function public.mentor_settle(uuid, date, integer, integer, text) to service_role;
