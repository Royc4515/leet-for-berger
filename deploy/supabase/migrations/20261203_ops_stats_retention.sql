-- ops_stats: two goal metrics instead of two all-time totals (t17 in the owner's dashboard review).
-- Leet's goal is "solutions, daily-quiz streaks and signed-in users who come back", but the page showed
-- "problems solved" and "code submissions" as all-time totals, which barely move from week to week.
-- They are replaced by "returning" (active in this range and the one before) and "quiz streak" (users
-- with daily quizzes on two days in a row inside the range, with the previous range for comparison).
-- The solved list ("הבעיות הכי פתורות") stays. Everything else is unchanged from 20261202_ops_stats_active.sql.
create or replace function public.ops_stats(p_from date, p_to date)
returns jsonb
language sql
stable
security definer
set search_path = public, auth
as $$
with
b as (
  select (p_from::timestamp at time zone 'Asia/Jerusalem') as s,
         ((p_to + 1)::timestamp at time zone 'Asia/Jerusalem') as e,
         (p_from - (p_to - p_from + 1))::timestamp at time zone 'Asia/Jerusalem' as ps
),
activity as (
  select user_id, submitted_at as at from quiz_daily_results
  union all select user_id, created_at from submissions
  union all select user_id, first_accepted_at from solves
  union all select user_id, updated_at from user_state
  -- a sign-in alone is activity too (only the latest one is kept, so it counts for the current period)
  union all select id, last_sign_in_at from auth.users where last_sign_in_at is not null
  -- don't touch / user_state keeps only its last update, so past weeks also need the synced days with a solve
  union all select us.user_id, (d.day::date)::timestamp at time zone 'Asia/Jerusalem'
    from user_state us, jsonb_array_elements_text(coalesce(us.state->'activeDays', '[]')) d(day)
   where d.day ~ '^\d{4}-\d{2}-\d{2}$'
),
last_active as (
  select u.id, greatest(u.last_sign_in_at, max(a.at)) as at
    from auth.users u left join activity a on a.user_id = u.id
   group by u.id, u.last_sign_in_at
),
k as (
  select
    (select count(*) from auth.users) as users_total,
    (select count(*) from auth.users, b where created_at >= b.s and created_at < b.e) as users_new,
    (select count(*) from auth.users, b where created_at >= b.ps and created_at < b.s) as users_new_prev,
    -- active = any activity inside the range; a user's last activity ever (last_active) undercounts past weeks
    (select count(distinct user_id) from activity, b where at >= b.s and at < b.e) as users_active,
    (select count(distinct user_id) from activity, b where at >= b.ps and at < b.s) as users_active_prev,
    -- returning: active in this range and in the one before it (signed-in users only: visitors have no id)
    (select count(*) from (
       select user_id from activity, b where at >= b.s and at < b.e
       intersect
       select user_id from activity, b where at >= b.ps and at < b.s) r) as users_returning,
    -- a streak: daily quizzes on two days in a row inside the range
    (select count(distinct q.user_id) from quiz_daily_results q
       join quiz_daily_results q2 on q2.user_id = q.user_id and q2.day = q.day + 1
      where q.day between p_from and p_to and q2.day between p_from and p_to) as quiz_streak,
    (select count(distinct q.user_id) from quiz_daily_results q
       join quiz_daily_results q2 on q2.user_id = q.user_id and q2.day = q.day + 1
      where q.day between p_from - (p_to - p_from + 1) and p_from - 1
        and q2.day between p_from - (p_to - p_from + 1) and p_from - 1) as quiz_streak_prev,
    (select count(*) from quiz_daily_results, b where submitted_at >= b.s and submitted_at < b.e) as quiz,
    (select count(*) from quiz_daily_results, b where submitted_at >= b.ps and submitted_at < b.s) as quiz_prev,
    (select coalesce(round(100.0 * sum(correct) / nullif(sum(total), 0)), 0) from quiz_daily_results, b
      where submitted_at >= b.s and submitted_at < b.e) as quiz_pct,
    (select count(distinct user_id) from quiz_daily_results, b where submitted_at >= b.s and submitted_at < b.e) as quiz_players,
    (select count(*) from user_state, jsonb_array_elements_text(coalesce(state->'activeDays', '[]')) d
      where d between p_from::text and p_to::text) as solve_days,
    (select count(*) from user_state, jsonb_array_elements_text(coalesce(state->'activeDays', '[]')) d
      where d between (p_from - (p_to - p_from + 1))::text and (p_from - 1)::text) as solve_days_prev,
    (select count(distinct user_id) from push_subscriptions) as push_users,
    (select count(*) from feedback, b where created_at >= b.s and created_at < b.e) as feedback_new,
    (select count(*) from feedback where read_at is null) as feedback_unread
)
select jsonb_build_object(
  'version', 1,
  'kpis', jsonb_build_array(
    jsonb_build_object('key', 'quiz', 'label', 'חידונים יומיים שהוגשו', 'value', k.quiz, 'previous', k.quiz_prev),
    jsonb_build_object('key', 'quiz_players', 'label', 'משתתפים בחידון', 'value', k.quiz_players),
    jsonb_build_object('key', 'quiz_pct', 'label', 'ציון ממוצע בחידון', 'value', k.quiz_pct, 'format', 'pct'),
    jsonb_build_object('key', 'solve_days', 'label', 'ימי פתרון (משתמש x יום)', 'value', k.solve_days, 'previous', k.solve_days_prev,
      'hint', 'כמה פעמים משתמש פתר לפחות בעיה אחת ביום'),
    jsonb_build_object('key', 'returning', 'label', 'חזרו מהתקופה הקודמת', 'value', k.users_returning,
      'hint', 'משתמשים מחוברים שהיו פעילים גם בתקופה הזו וגם בזו שלפניה'),
    jsonb_build_object('key', 'quiz_streak', 'label', 'ברצף חידון (2+ ימים)', 'value', k.quiz_streak, 'previous', k.quiz_streak_prev,
      'hint', 'משתמשים שהגישו את החידון היומי ביומיים רצופים לפחות בתקופה'),
    jsonb_build_object('key', 'push', 'label', 'מנויי תזכורות', 'value', k.push_users),
    jsonb_build_object('key', 'feedback', 'label', 'משובים חדשים', 'value', k.feedback_new)
  ),
  'users', jsonb_build_object(
    'total', k.users_total,
    'newInPeriod', k.users_new,
    'previousNew', k.users_new_prev,
    'activeInPeriod', k.users_active,
    'previousActive', k.users_active_prev,
    'recent', coalesce((
      select jsonb_agg(r order by r->>'lastActiveAt' desc nulls last)
        from (
          select jsonb_build_object(
                   'id', u.id,
                   'email', u.email,
                   'name', p.display_name,
                   'createdAt', u.created_at,
                   'lastActiveAt', la.at,
                   'detail', concat(
                     (select count(*) from user_state us, jsonb_each(coalesce(us.state->'problems', '{}')) pr
                       where us.user_id = u.id and pr.value->>'status' = 'solved'), ' פתורות · ',
                     (select count(*) from quiz_daily_results q where q.user_id = u.id), ' חידונים')
                 ) as r
            from auth.users u
            join last_active la on la.id = u.id
            left join profiles p on p.user_id = u.id
           order by la.at desc nulls last
           limit 50
        ) x), '[]'::jsonb)
  ),
  'lists', jsonb_build_array(
    jsonb_build_object('key', 'solved', 'title', 'הבעיות הכי פתורות (מצטבר)', 'items', coalesce((
      select jsonb_agg(jsonb_build_object('label', key, 'count', n) order by n desc)
        from (select pr.key, count(*) n from user_state, jsonb_each(coalesce(state->'problems', '{}')) pr
               where pr.value->>'status' = 'solved'
               group by 1 order by 2 desc limit 10) t), '[]'::jsonb)),
    jsonb_build_object('key', 'feedback_kinds', 'title', 'סוגי משוב', 'items', coalesce((
      select jsonb_agg(jsonb_build_object('label', kind, 'count', n) order by n desc)
        from (select kind, count(*) n from feedback, b
               where created_at >= b.s and created_at < b.e group by 1) t), '[]'::jsonb))
  ),
  'alerts', case when k.feedback_unread > 0
    then jsonb_build_array(jsonb_build_object('level', 'info', 'text',
           concat(k.feedback_unread, ' משובים שעוד לא נקראו (הקריאה השבועית פותחת להם issue).')))
    else '[]'::jsonb end
)
from k;
$$;

revoke all on function public.ops_stats(date, date) from public, anon, authenticated;
grant execute on function public.ops_stats(date, date) to service_role;
