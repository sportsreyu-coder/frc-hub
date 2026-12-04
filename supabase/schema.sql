-- FRC Hub — database schema
-- Run in the Supabase SQL editor (Project -> SQL Editor -> New query).
-- Safe to re-run in full after a migration (e.g. new columns below) --
-- every `create policy` is preceded by a matching `drop policy if
-- exists` so re-running never fails on "policy already exists".
--
-- Written for a project with "Automatically expose new tables" turned OFF
-- (Settings -> API -> the Data API security toggles) -- so the table gets
-- an explicit grant below instead of relying on that default. RLS still
-- does the actual per-row access control; the grant just lets the
-- authenticated role reach the table at all.

grant usage on schema public to authenticated;
grant usage on schema public to anon;

-- One row per signed-in user, holding their entire Season Tracker state
-- (milestone/task progress, custom events, subteam roster, mechanisms,
-- team members, task assignments) as a single JSON blob -- see
-- js/season.js's currentStateSnapshot()/applyCloudSnapshot() for the
-- exact shape. A single JSONB column is deliberate here: this data is
-- always read/written as one unit per user, never queried by field, so a
-- fully normalized schema would just add migration overhead with no
-- benefit.
create table if not exists public.season_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.season_data enable row level security;

drop policy if exists "Users can view their own season data" on public.season_data;
create policy "Users can view their own season data"
  on public.season_data for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own season data" on public.season_data;
create policy "Users can insert their own season data"
  on public.season_data for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own season data" on public.season_data;
create policy "Users can update their own season data"
  on public.season_data for update
  using (auth.uid() = user_id);

grant select, insert, update on public.season_data to authenticated;

-- ---- Forum ----
--
-- One row per signed-in user, giving their posts a real team identity
-- instead of an anonymous username. Publicly readable (a post's author
-- badge needs to render for anonymous visitors too) but only editable by
-- its own owner.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  team_number text not null,
  team_name text,
  district text,
  display_name text,
  avatar_color text,
  signature text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Added after the initial release for personal profile customization
-- (header display name, avatar color, forum signature). Kept as
-- explicit alters so re-running this file against an already-
-- provisioned database picks up the new columns without dropping data.
alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists avatar_color text;
alter table public.profiles add column if not exists signature text;

alter table public.profiles enable row level security;

drop policy if exists "Profiles are publicly readable" on public.profiles;
create policy "Profiles are publicly readable"
  on public.profiles for select
  using (true);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

grant select on public.profiles to anon;
grant select, insert, update on public.profiles to authenticated;

-- Threads. `board` is a slug from js/forum-data.js's BOARDS registry --
-- either a district (e.g. "district-chesapeake") or a team-to-team
-- matchmaking category (e.g. "team2team-parts"). Anyone can read; only
-- signed-in users with a profile can start one, and only the author can
-- edit/delete their own.
--
-- author_id references profiles, not auth.users directly, on purpose:
-- profiles.id IS a user's auth id (1:1), so this still identifies the
-- user, but it (a) requires a team profile to exist before a post can,
-- enforcing "set your team number first" at the database level, and
-- (b) lets PostgREST embed the author's team info directly in one query
-- (select "*, profiles(...)"), which a reference to auth.users can't do
-- since that schema isn't exposed to the API.
create table if not exists public.forum_posts (
  id uuid primary key default gen_random_uuid(),
  board text not null,
  title text not null,
  body text not null,
  author_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.forum_posts enable row level security;

drop policy if exists "Forum posts are publicly readable" on public.forum_posts;
create policy "Forum posts are publicly readable"
  on public.forum_posts for select
  using (true);

drop policy if exists "Users can create their own forum posts" on public.forum_posts;
create policy "Users can create their own forum posts"
  on public.forum_posts for insert
  with check (auth.uid() = author_id);

drop policy if exists "Users can update their own forum posts" on public.forum_posts;
create policy "Users can update their own forum posts"
  on public.forum_posts for update
  using (auth.uid() = author_id);

drop policy if exists "Users can delete their own forum posts" on public.forum_posts;
create policy "Users can delete their own forum posts"
  on public.forum_posts for delete
  using (auth.uid() = author_id);

grant select on public.forum_posts to anon;
grant select, insert, update, delete on public.forum_posts to authenticated;

create index if not exists forum_posts_board_created_idx on public.forum_posts (board, created_at desc);

-- Replies, same access pattern as posts (see forum_posts.author_id above
-- for why this references profiles rather than auth.users).
create table if not exists public.forum_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.forum_posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.forum_replies enable row level security;

drop policy if exists "Forum replies are publicly readable" on public.forum_replies;
create policy "Forum replies are publicly readable"
  on public.forum_replies for select
  using (true);

drop policy if exists "Users can create their own forum replies" on public.forum_replies;
create policy "Users can create their own forum replies"
  on public.forum_replies for insert
  with check (auth.uid() = author_id);

drop policy if exists "Users can delete their own forum replies" on public.forum_replies;
create policy "Users can delete their own forum replies"
  on public.forum_replies for delete
  using (auth.uid() = author_id);

grant select on public.forum_replies to anon;
grant select, insert, delete on public.forum_replies to authenticated;

create index if not exists forum_replies_post_idx on public.forum_replies (post_id, created_at asc);

-- ---- Teams ----
--
-- A team is the real multi-user entity mentor/student accounts attach to
-- (see js/team.js). `team_data` below replaces `season_data` as the thing
-- Season Tracker syncs to once a user is on a team -- season_data above is
-- left fully intact as the fallback for solo/no-team use, exactly as it
-- works today.
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  team_number text not null,
  team_name text,
  district text,
  join_code_student text not null unique,
  join_code_mentor text not null unique,
  -- Bumped by start_new_season() below -- just a counter used to decide
  -- "has this team's season already been reset this cycle", not tied to
  -- any particular calendar math.
  current_season_year int not null default extract(year from now())::int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Catch-up for a teams table created before these columns existed --
-- `create table if not exists` above is a no-op on an existing table, so
-- without this create_team()/join_team() fail with "column ... does not
-- exist". Existing rows get fresh codes backfilled before the not-null
-- and uniqueness rules are applied.
-- The original FRC Hub Pro schema had teams as one row per *user*, with
-- id referencing auth.users and per-user insert/update policies. Strip
-- that so ids are independent and writes only go through the RPCs below.
alter table public.teams drop constraint if exists teams_id_fkey;
drop policy if exists "Teams can view their own row" on public.teams;
drop policy if exists "Teams can insert their own row" on public.teams;
drop policy if exists "Teams can update their own row" on public.teams;
revoke insert, update, delete on public.teams from authenticated;
alter table public.teams alter column id set default gen_random_uuid();
alter table public.teams add column if not exists team_name text;
alter table public.teams add column if not exists district text;
alter table public.teams add column if not exists join_code_student text;
alter table public.teams add column if not exists join_code_mentor text;
alter table public.teams add column if not exists current_season_year int not null default extract(year from now())::int;
alter table public.teams add column if not exists created_at timestamptz not null default now();
alter table public.teams add column if not exists updated_at timestamptz not null default now();
update public.teams set join_code_student = upper(substr(md5(gen_random_uuid()::text), 1, 6)) where join_code_student is null;
update public.teams set join_code_mentor = upper(substr(md5(gen_random_uuid()::text), 1, 6)) where join_code_mentor is null;
alter table public.teams alter column join_code_student set not null;
alter table public.teams alter column join_code_mentor set not null;
create unique index if not exists teams_join_code_student_key on public.teams (join_code_student);
create unique index if not exists teams_join_code_mentor_key on public.teams (join_code_mentor);

-- One row per *user*, not per (team, user) -- a person is on exactly one
-- team at a time, enforced here by user_id being the primary key instead
-- of needing a separate uniqueness check everywhere.
create table if not exists public.team_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  team_id uuid not null references public.teams (id) on delete cascade,
  role text not null check (role in ('mentor', 'student')),
  -- Which subteam a student is on -- used for the roster chip color and
  -- for technical_captain/nontechnical_captain scoping. Meaningless for
  -- mentors.
  subteam text not null default 'cross-team'
    check (subteam in ('design', 'mechanical', 'electrical', 'programming', 'business', 'cross-team')),
  -- Subset of: team_captain, technical_captain, nontechnical_captain,
  -- design_captain, mechanical_captain, electrical_captain,
  -- programming_captain, business_captain -- see js/team.js's
  -- CAPTAIN_SCOPES for what each one can assign. Meaningful for students
  -- only; mentors already have full access regardless of this.
  captain_roles text[] not null default '{}'
    check (captain_roles <@ array['team_captain','technical_captain','nontechnical_captain','design_captain','mechanical_captain','electrical_captain','programming_captain','business_captain']::text[]),
  -- Ownership/admin tier, independent of role -- a mentor does NOT get
  -- this just by joining (see join_team() below); only the team's
  -- creator starts with it, and an existing admin has to grant it to a
  -- co-mentor explicitly (grant_admin()). Gates team-wide/irreversible
  -- actions (join codes, deleting the team, starting a new season,
  -- removing another mentor) that a newly-joined mentor shouldn't be
  -- able to do on day one. Meaningless for students.
  is_admin boolean not null default false,
  joined_at timestamptz not null default now()
);

-- Added after the initial release, once teams already had co-mentors
-- with full admin rights just from joining -- see is_admin's comment
-- above. Kept as an explicit alter so re-running this file against an
-- already-provisioned database picks up the column without dropping
-- data; existing mentor rows default to false and get reconciled by the
-- backfill below (first mentor per team becomes its admin).
alter table public.team_members add column if not exists is_admin boolean not null default false;

update public.team_members tm
  set is_admin = true
  where tm.role = 'mentor'
    and not exists (select 1 from public.team_members tm2 where tm2.team_id = tm.team_id and tm2.is_admin)
    and tm.user_id = (
      select user_id from public.team_members tm3
      where tm3.team_id = tm.team_id and tm3.role = 'mentor'
      order by tm3.joined_at asc limit 1
    );

create index if not exists team_members_team_idx on public.team_members (team_id);

-- The shared Season Tracker blob for a team -- same shape/purpose as
-- season_data above (see its comment: one JSONB column because it's
-- always read/written as a whole, never queried by field), just keyed by
-- team instead of user, since every member of a team now reads and writes
-- one shared state instead of each having their own. Completed grants
-- (`completedGrants` inside the blob, written by js/season.js) live here
-- too rather than in a separate table, for the same reason.
create table if not exists public.team_data (
  team_id uuid primary key references public.teams (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- One row per "start new season" (see start_new_season() below) -- a
-- snapshot of team_data right before it gets cleared, so a mentor
-- resetting completed grants/progress for the new season doesn't actually
-- destroy last season's record.
create table if not exists public.season_history (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  season_label text not null,
  data jsonb not null,
  archived_at timestamptz not null default now()
);

create index if not exists season_history_team_idx on public.season_history (team_id, archived_at desc);

alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_data enable row level security;
alter table public.season_history enable row level security;

-- ---- Helper functions ----
--
-- security definer + a fixed search_path so these can read team_members
-- from inside a policy on team_members/teams itself without the policy
-- recursing into itself -- the standard Supabase pattern for this.
create or replace function public.my_team_id()
returns uuid
language sql stable security definer set search_path = public as $$
  select team_id from public.team_members where user_id = auth.uid();
$$;

create or replace function public.is_mentor_of(t uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.team_members
    where user_id = auth.uid() and team_id = t and role = 'mentor'
  );
$$;

create or replace function public.is_team_captain_of(t uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.team_members
    where user_id = auth.uid() and team_id = t and 'team_captain' = any(captain_roles)
  );
$$;

create or replace function public.is_admin_of(t uuid)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.team_members
    where user_id = auth.uid() and team_id = t and role = 'mentor' and is_admin
  );
$$;

grant execute on function public.my_team_id() to authenticated;
grant execute on function public.is_mentor_of(uuid) to authenticated;
grant execute on function public.is_team_captain_of(uuid) to authenticated;
grant execute on function public.is_admin_of(uuid) to authenticated;

-- Role-preset student invites. A mentor creates one (create_student_invite)
-- with a subteam and/or captain roles already chosen; whoever redeems the
-- code via join_team() lands on the team with those roles applied, so the
-- mentor doesn't have to edit the roster afterward. Single-use. Always
-- joins as a student -- mentors are added with the mentor join code.
-- No direct grants: written/read only through the RPCs below.
create table if not exists public.team_invites (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  code text not null unique,
  label text,
  subteam text not null default 'cross-team'
    check (subteam in ('design', 'mechanical', 'electrical', 'programming', 'business', 'cross-team')),
  captain_roles text[] not null default '{}'
    check (captain_roles <@ array['team_captain','technical_captain','nontechnical_captain','design_captain','mechanical_captain','electrical_captain','programming_captain','business_captain']::text[]),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references auth.users (id) on delete set null,
  used_at timestamptz
);
-- Added later: who the invite was emailed to, which role it grants, and when
-- the email went out. Links last 7 days; expired ones are never redeemable
-- (join_team checks expires_at) and the mentor must create a fresh one.
alter table public.team_invites add column if not exists email text;
alter table public.team_invites add column if not exists role text not null default 'student'
  check (role in ('student', 'mentor'));
alter table public.team_invites add column if not exists emailed_at timestamptz;
alter table public.team_invites alter column expires_at set default now() + interval '7 days';
create index if not exists team_invites_team_idx on public.team_invites (team_id);
alter table public.team_invites enable row level security;

-- ---- RLS ----
--
-- teams/team_members get NO insert/update/delete grant to authenticated
-- at all -- every write goes through a security-definer RPC below, which
-- re-checks the caller's role itself. That's what stops a plain student
-- from e.g. editing their own row to grant themselves the mentor role,
-- and means join codes never need a "select every team" policy (joining
-- goes through join_team() below, not a direct select+insert).
drop policy if exists "Members can view their own team" on public.teams;
create policy "Members can view their own team"
  on public.teams for select
  using (id = public.my_team_id());

drop policy if exists "Members can view their team roster" on public.team_members;
create policy "Members can view their team roster"
  on public.team_members for select
  using (team_id = public.my_team_id());

drop policy if exists "Team members can view their shared season data" on public.team_data;
create policy "Team members can view their shared season data"
  on public.team_data for select
  using (team_id = public.my_team_id());

drop policy if exists "Team members can insert their shared season data" on public.team_data;
create policy "Team members can insert their shared season data"
  on public.team_data for insert
  with check (team_id = public.my_team_id());

drop policy if exists "Team members can update their shared season data" on public.team_data;
create policy "Team members can update their shared season data"
  on public.team_data for update
  using (team_id = public.my_team_id());

drop policy if exists "Members can view their season history" on public.season_history;
create policy "Members can view their season history"
  on public.season_history for select
  using (team_id = public.my_team_id());

-- teams is granted column-by-column at the very end of this file (after
-- every later `add column`), so students can't read join_code_mentor.
grant select on public.team_members to authenticated;
grant select on public.season_history to authenticated;
grant select, insert, update on public.team_data to authenticated;

-- ---- RPCs ----
--
-- State-changing, multi-step, or sensitive operations all go through
-- these instead of a direct table write -- see the no-insert/update-grant
-- note above. Each one re-derives the caller from auth.uid() and checks
-- their membership/role itself, so it's safe to expose to any
-- authenticated user.
create or replace function public.generate_join_code()
returns text
language sql stable as $$
  -- 8 hex characters (~4.3 billion values). Codes minted before this
  -- change are 6 characters and keep working until regenerated.
  select upper(substr(md5(gen_random_uuid()::text), 1, 8));
$$;

drop function if exists public.create_team(text, text, text);
create or replace function public.create_team(p_team_number text, p_team_name text, p_district text, p_role text default 'mentor')
returns public.teams
language plpgsql security definer set search_path = public as $$
declare
  v_team public.teams;
  v_student_code text;
  v_mentor_code text;
begin
  p_role := coalesce(nullif(trim(p_role), ''), 'mentor');
  if p_role <> 'mentor' then
    raise exception 'Only mentors can create a team. Students should join an existing team with a join code.';
  end if;

  if exists (select 1 from public.team_members where user_id = auth.uid()) then
    raise exception 'You are already on a team.';
  end if;

  loop
    v_student_code := public.generate_join_code();
    exit when not exists (select 1 from public.teams where join_code_student = v_student_code or join_code_mentor = v_student_code);
  end loop;
  loop
    v_mentor_code := public.generate_join_code();
    exit when v_mentor_code <> v_student_code
      and not exists (select 1 from public.teams where join_code_student = v_mentor_code or join_code_mentor = v_mentor_code);
  end loop;

  insert into public.teams (team_number, team_name, district, join_code_student, join_code_mentor)
  values (trim(p_team_number), nullif(trim(p_team_name), ''), nullif(p_district, ''), v_student_code, v_mentor_code)
  returning * into v_team;

  -- The creator is the one case that starts as admin outright -- there's
  -- no one else yet to have granted it. Only mentors can create a team
  -- (students must join with a code), so this is always true.
  insert into public.team_members (user_id, team_id, role, is_admin) values (auth.uid(), v_team.id, p_role, true);
  insert into public.team_data (team_id, data) values (v_team.id, '{}'::jsonb);

  return v_team;
end;
$$;

create or replace function public.join_team(p_code text)
returns public.teams
language plpgsql security definer set search_path = public as $$
declare
  v_team public.teams;
  v_role text;
  v_is_admin boolean := false;
  v_invite public.team_invites;
begin
  if exists (select 1 from public.team_members where user_id = auth.uid()) then
    raise exception 'You are already on a team.';
  end if;

  select * into v_invite from public.team_invites
    where code = upper(trim(p_code)) and used_at is null and expires_at > now()
    for update;
  if found then
    select * into v_team from public.teams where id = v_invite.team_id;
    v_role := v_invite.role;
  else
  select * into v_team from public.teams where join_code_student = upper(trim(p_code));
  if found then
    v_role := 'student';
  else
    select * into v_team from public.teams where join_code_mentor = upper(trim(p_code));
    if found then v_role := 'mentor'; end if;
  end if;
  end if;

  if v_team.id is null then
    raise exception 'That join code was not found. Double-check it with your mentor.';
  end if;

  -- A mentor joining via the mentor code never arrives with admin rights
  -- already -- an existing admin has to grant that explicitly afterward
  -- (see grant_admin()) -- EXCEPT when the team has no admin yet (e.g.
  -- every admin has since left); then the first mentor through the door
  -- becomes it, so the team is never left permanently unownable.
  if v_role = 'mentor' then
    v_is_admin := not exists (select 1 from public.team_members where team_id = v_team.id and role = 'mentor' and is_admin);
  end if;

  if v_invite.id is not null then
    -- A mentor invite never carries admin rights (same rule as the mentor code).
    if v_invite.role = 'mentor' then
      insert into public.team_members (user_id, team_id, role, subteam, captain_roles, is_admin)
        values (auth.uid(), v_team.id, 'mentor', v_invite.subteam, v_invite.captain_roles,
          not exists (select 1 from public.team_members where team_id = v_team.id and role = 'mentor' and is_admin));
    else
      insert into public.team_members (user_id, team_id, role, subteam, captain_roles)
        values (auth.uid(), v_team.id, 'student', v_invite.subteam, v_invite.captain_roles);
    end if;
    update public.team_invites set used_by = auth.uid(), used_at = now() where id = v_invite.id;
  else
    insert into public.team_members (user_id, team_id, role, is_admin) values (auth.uid(), v_team.id, v_role, v_is_admin);
  end if;

  -- The returned row goes straight back to the caller, so a student
  -- must not get the mentor join code in it.
  if v_role is distinct from 'mentor' then
    v_team.join_code_mentor := null;
  end if;

  return v_team;
end;
$$;

-- Mentor-only: mint a single-use invite (7-day expiry) with roles
-- pre-assigned. Inviting another mentor requires admin rights.
drop function if exists public.create_student_invite(text, text, text[]);
create or replace function public.create_student_invite(p_label text, p_subteam text, p_captain_roles text[], p_email text default null, p_role text default 'student')
returns public.team_invites
language plpgsql security definer set search_path = public as $$
declare
  v_team_id uuid;
  v_code text;
  v_invite public.team_invites;
begin
  select team_id into v_team_id from public.team_members where user_id = auth.uid();
  if v_team_id is null or not public.is_mentor_of(v_team_id) then
    raise exception 'Only mentors can invite students.';
  end if;
  p_role := coalesce(nullif(trim(p_role), ''), 'student');
  if p_role not in ('student', 'mentor') then
    raise exception 'Invalid invite role.';
  end if;
  if p_role = 'mentor' and not public.is_admin_of(v_team_id) then
    raise exception 'Only team admins can invite mentors.';
  end if;
  loop
    v_code := public.generate_join_code();
    exit when not exists (select 1 from public.teams where join_code_student = v_code or join_code_mentor = v_code)
      and not exists (select 1 from public.team_invites where code = v_code);
  end loop;
  insert into public.team_invites (team_id, code, label, subteam, captain_roles, created_by, email, role, expires_at)
    values (v_team_id, v_code, nullif(trim(p_label), ''), coalesce(p_subteam, 'cross-team'), coalesce(p_captain_roles, '{}'),
      auth.uid(), nullif(lower(trim(p_email)), ''), p_role, now() + interval '7 days')
    returning * into v_invite;
  return v_invite;
end;
$$;

-- Mentor-only: every invite this team has made (pending, used, expired) so
-- mentors can see who they've invited. Redeemability is derived client-side
-- from used_at / expires_at.
create or replace function public.list_student_invites()
returns setof public.team_invites
language sql security definer set search_path = public stable as $$
  select i.* from public.team_invites i
  where i.team_id = public.my_team_id() and public.is_mentor_of(i.team_id)
  order by i.created_at desc
  limit 200;
$$;

-- Called by the send-invite edge function after it emails the link.
create or replace function public.mark_invite_emailed(p_invite_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.team_invites set emailed_at = now()
  where id = p_invite_id and team_id = public.my_team_id() and public.is_mentor_of(team_id);
end;
$$;

create or replace function public.revoke_student_invite(p_invite_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_team_id uuid;
begin
  select team_id into v_team_id from public.team_members where user_id = auth.uid();
  if v_team_id is null or not public.is_mentor_of(v_team_id) then
    raise exception 'Only mentors can revoke invites.';
  end if;
  delete from public.team_invites where id = p_invite_id and team_id = v_team_id and used_at is null;
end;
$$;

grant execute on function public.create_student_invite(text, text, text[], text, text) to authenticated;
grant execute on function public.mark_invite_emailed(uuid) to authenticated;
grant execute on function public.list_student_invites() to authenticated;
grant execute on function public.revoke_student_invite(uuid) to authenticated;

create or replace function public.leave_team()
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_team_id uuid;
  v_role text;
  v_is_admin boolean;
  v_other_mentors int;
  v_other_admins int;
begin
  select team_id, role, is_admin into v_team_id, v_role, v_is_admin from public.team_members where user_id = auth.uid();
  if v_team_id is null then
    raise exception 'You are not on a team.';
  end if;

  if v_role = 'mentor' then
    select count(*) into v_other_mentors from public.team_members
      where team_id = v_team_id and role = 'mentor' and user_id <> auth.uid();
    if v_other_mentors = 0 then
      raise exception 'You are the only mentor on this team -- promote a co-mentor first, or delete the team instead.';
    end if;
    if v_is_admin then
      select count(*) into v_other_admins from public.team_members
        where team_id = v_team_id and role = 'mentor' and is_admin and user_id <> auth.uid();
      if v_other_admins = 0 then
        raise exception 'You are the only admin on this team -- grant admin to a co-mentor first, or delete the team instead.';
      end if;
    end if;
  end if;

  delete from public.team_members where user_id = auth.uid();
end;
$$;

create or replace function public.delete_team()
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_team_id uuid;
begin
  select team_id into v_team_id from public.team_members where user_id = auth.uid() and role = 'mentor' and is_admin;
  if v_team_id is null then
    raise exception 'Only a team admin can delete the team.';
  end if;
  delete from public.teams where id = v_team_id; -- cascades team_members/team_data/season_history
end;
$$;

create or replace function public.regenerate_join_code(p_team_id uuid, p_which text)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_code text;
begin
  if not public.is_admin_of(p_team_id) then
    raise exception 'Only a team admin can regenerate a join code.';
  end if;
  if p_which not in ('student', 'mentor') then
    raise exception 'Unknown join code type.';
  end if;

  loop
    v_code := public.generate_join_code();
    exit when not exists (select 1 from public.teams where join_code_student = v_code or join_code_mentor = v_code);
  end loop;

  if p_which = 'student' then
    update public.teams set join_code_student = v_code, updated_at = now() where id = p_team_id;
  else
    update public.teams set join_code_mentor = v_code, updated_at = now() where id = p_team_id;
  end if;

  return v_code;
end;
$$;

create or replace function public.update_team_info(p_team_id uuid, p_team_number text, p_team_name text, p_district text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin_of(p_team_id) then
    raise exception 'Only a team admin can edit team info.';
  end if;
  update public.teams
    set team_number = trim(p_team_number),
        team_name = nullif(trim(p_team_name), ''),
        district = nullif(p_district, ''),
        updated_at = now()
    where id = p_team_id;
end;
$$;

-- Mentors can set any student's (or captain's) subteam/captain roles. A
-- team_captain can do the same but only for student rows -- never their
-- own, never a mentor's -- which is what gives the Team Captain role its
-- extra "roster edit" permission without letting it escalate to mentor.
create or replace function public.set_member_roles(p_user_id uuid, p_subteam text, p_captain_roles text[])
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_team_id uuid;
  v_target_team_id uuid;
  v_target_role text;
begin
  select team_id into v_team_id from public.team_members where user_id = auth.uid();
  select team_id, role into v_target_team_id, v_target_role from public.team_members where user_id = p_user_id;

  if v_team_id is null or v_target_team_id is distinct from v_team_id then
    raise exception 'That person is not on your team.';
  end if;
  if not (public.is_mentor_of(v_team_id)
      or (public.is_team_captain_of(v_team_id) and v_target_role = 'student' and p_user_id <> auth.uid())) then
    raise exception 'You do not have permission to change that.';
  end if;

  update public.team_members set subteam = p_subteam, captain_roles = p_captain_roles where user_id = p_user_id;
end;
$$;

create or replace function public.remove_member(p_user_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_team_id uuid;
  v_target_team_id uuid;
  v_target_role text;
begin
  if p_user_id = auth.uid() then
    raise exception 'Use "Leave team" to remove yourself.';
  end if;

  select team_id into v_team_id from public.team_members where user_id = auth.uid();
  select team_id, role into v_target_team_id, v_target_role from public.team_members where user_id = p_user_id;

  if v_team_id is null or v_target_team_id is distinct from v_team_id then
    raise exception 'That person is not on your team.';
  end if;
  -- Removing a mentor is an admin-only action (otherwise any co-mentor
  -- could remove the team's actual admin and strand it); removing a
  -- student follows the regular mentor/team-captain roster permission.
  if v_target_role = 'mentor' then
    if not public.is_admin_of(v_team_id) then
      raise exception 'Only a team admin can remove a mentor.';
    end if;
  elsif not (public.is_mentor_of(v_team_id) or public.is_team_captain_of(v_team_id)) then
    raise exception 'You do not have permission to remove that person.';
  end if;

  delete from public.team_members where user_id = p_user_id;
end;
$$;

create or replace function public.promote_to_mentor(p_user_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_team_id uuid;
  v_target_team_id uuid;
begin
  select team_id into v_team_id from public.team_members where user_id = auth.uid();
  if v_team_id is null or not public.is_mentor_of(v_team_id) then
    raise exception 'Only a mentor can promote someone to mentor.';
  end if;
  select team_id into v_target_team_id from public.team_members where user_id = p_user_id;
  if v_target_team_id is distinct from v_team_id then
    raise exception 'That person is not on your team.';
  end if;

  update public.team_members set role = 'mentor', captain_roles = '{}' where user_id = p_user_id;
end;
$$;

-- Lets a mentor step down to student. Stepping down reuses leave_team()'s
-- "don't strand the team" guards, since it frees the same mentor seat.
-- A student can NOT make themselves a mentor here -- that would let any
-- student self-grant budget approval, sponsor editing and member removal.
-- Becoming a mentor goes through an existing mentor (promote_to_mentor())
-- or the mentor join code/invite. The one exception is a team that has no
-- mentor at all (e.g. its only mentor's account was deleted): then the
-- first student to step up becomes mentor and admin, so the team is never
-- left permanently unownable.
create or replace function public.switch_my_role(p_new_role text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_team_id uuid;
  v_role text;
  v_is_admin boolean;
  v_other_mentors int;
  v_other_admins int;
begin
  if p_new_role not in ('mentor', 'student') then
    raise exception 'Unknown role.';
  end if;

  select team_id, role, is_admin into v_team_id, v_role, v_is_admin from public.team_members where user_id = auth.uid();
  if v_team_id is null then
    raise exception 'You are not on a team.';
  end if;
  if v_role = p_new_role then
    return;
  end if;

  if v_role = 'mentor' then
    select count(*) into v_other_mentors from public.team_members
      where team_id = v_team_id and role = 'mentor' and user_id <> auth.uid();
    if v_other_mentors = 0 then
      raise exception 'You are the only mentor on this team -- promote a co-mentor first, or delete the team instead.';
    end if;
    if v_is_admin then
      select count(*) into v_other_admins from public.team_members
        where team_id = v_team_id and role = 'mentor' and is_admin and user_id <> auth.uid();
      if v_other_admins = 0 then
        raise exception 'You are the only admin on this team -- grant admin to a co-mentor first, or delete the team instead.';
      end if;
    end if;
    update public.team_members set role = 'student', is_admin = false where user_id = auth.uid();
  else
    if exists (select 1 from public.team_members where team_id = v_team_id and role = 'mentor') then
      raise exception 'Ask one of your team''s mentors to promote you to mentor.';
    end if;
    update public.team_members
      set role = 'mentor', captain_roles = '{}', is_admin = true
      where user_id = auth.uid();
  end if;
end;
$$;

-- How a co-mentor actually gets admin/ownership rights -- join_team()
-- never grants it to anyone but the first mentor on a team (see its
-- comment), so every mentor after that has to be handed it explicitly
-- by someone who already has it.
create or replace function public.grant_admin(p_user_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_team_id uuid;
  v_target_team_id uuid;
  v_target_role text;
begin
  select team_id into v_team_id from public.team_members where user_id = auth.uid();
  if v_team_id is null or not public.is_admin_of(v_team_id) then
    raise exception 'Only a team admin can grant admin.';
  end if;

  select team_id, role into v_target_team_id, v_target_role from public.team_members where user_id = p_user_id;
  if v_target_team_id is distinct from v_team_id then
    raise exception 'That person is not on your team.';
  end if;
  if v_target_role <> 'mentor' then
    raise exception 'Only a mentor can be made an admin.';
  end if;

  update public.team_members set is_admin = true where user_id = p_user_id;
end;
$$;

-- Archives the team's current shared blob into season_history, then
-- clears just the parts of it that are meant to reset each year
-- (completed grants, checklist/calendar progress, and who's assigned to
-- what) -- team settings like roster size, mechanisms, and Open Alliance
-- preferences carry over, since those describe the team rather than the
-- season.
create or replace function public.start_new_season(p_team_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_data jsonb;
  v_year int;
begin
  if not public.is_admin_of(p_team_id) then
    raise exception 'Only a team admin can start a new season.';
  end if;

  select data into v_data from public.team_data where team_id = p_team_id;
  select current_season_year into v_year from public.teams where id = p_team_id;

  insert into public.season_history (team_id, season_label, data)
    values (p_team_id, v_year || '-' || (v_year + 1), coalesce(v_data, '{}'::jsonb));

  update public.team_data
    set data = (coalesce(v_data, '{}'::jsonb) - 'progress' - 'completedGrants' - 'assignments'),
        updated_at = now()
    where team_id = p_team_id;

  update public.teams set current_season_year = v_year + 1, updated_at = now() where id = p_team_id;
end;
$$;

grant execute on function public.create_team(text, text, text, text) to authenticated;
grant execute on function public.join_team(text) to authenticated;
grant execute on function public.leave_team() to authenticated;
grant execute on function public.delete_team() to authenticated;
grant execute on function public.regenerate_join_code(uuid, text) to authenticated;
grant execute on function public.update_team_info(uuid, text, text, text) to authenticated;
grant execute on function public.set_member_roles(uuid, text, text[]) to authenticated;
grant execute on function public.switch_my_role(text) to authenticated;
grant execute on function public.remove_member(uuid) to authenticated;
grant execute on function public.promote_to_mentor(uuid) to authenticated;
grant execute on function public.grant_admin(uuid) to authenticated;
grant execute on function public.start_new_season(uuid) to authenticated;

-- ---- Forum safety (E4) ----
--
-- site_admins is deliberately not reachable through the API at all --
-- no select/insert/update policy or grant, for anyone, including
-- authenticated. The site owner manages it directly in the Supabase
-- table editor (or SQL editor) by adding their own email as a row.
-- is_site_admin() below is security definer, so it can still read this
-- table from inside a policy despite that -- the standard pattern this
-- file already uses for my_team_id()/is_admin_of() above.
create table if not exists public.site_admins (
  email text primary key
);
alter table public.site_admins enable row level security;

create or replace function public.is_site_admin()
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.site_admins where email = auth.jwt() ->> 'email');
$$;
grant execute on function public.is_site_admin() to authenticated;

-- A report always points at exactly one post or reply (never both) --
-- enforced below rather than needing two nullable FKs to be reasoned
-- about separately everywhere a report is read.
create table if not exists public.forum_reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references public.forum_posts (id) on delete cascade,
  reply_id uuid references public.forum_replies (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null,
  created_at timestamptz not null default now(),
  resolved boolean not null default false,
  constraint forum_reports_one_target check (
    (post_id is not null and reply_id is null) or (post_id is null and reply_id is not null)
  )
);

alter table public.forum_reports enable row level security;

drop policy if exists "Users can file their own reports" on public.forum_reports;
create policy "Users can file their own reports"
  on public.forum_reports for insert
  with check (auth.uid() = reporter_id);

drop policy if exists "Site admins can view reports" on public.forum_reports;
create policy "Site admins can view reports"
  on public.forum_reports for select
  using (public.is_site_admin());

drop policy if exists "Site admins can resolve reports" on public.forum_reports;
create policy "Site admins can resolve reports"
  on public.forum_reports for update
  using (public.is_site_admin());

grant select, insert, update on public.forum_reports to authenticated;

create index if not exists forum_reports_created_idx on public.forum_reports (created_at desc) where not resolved;

-- Lets the moderation queue's "Delete" action actually remove a
-- reported post/reply, not just mark the report resolved. Additive to
-- the author-only delete policies already on these tables above (a
-- row is deletable by its author OR a site admin).
drop policy if exists "Site admins can delete any forum post" on public.forum_posts;
create policy "Site admins can delete any forum post"
  on public.forum_posts for delete
  using (public.is_site_admin());

drop policy if exists "Site admins can delete any forum reply" on public.forum_replies;
create policy "Site admins can delete any forum reply"
  on public.forum_replies for delete
  using (public.is_site_admin());

-- ---- Self-serve data deletion (G5) ----
--
-- Deletes everything this app stores FOR the caller that it alone
-- controls: their profile (forum_posts/forum_replies cascade from
-- that via author_id's FK) and their solo season_data row. It
-- deliberately does NOT touch team_data (shared with teammates, not
-- solely theirs) or team_members (leaving/removing from a team is its
-- own, already-guarded flow via leave_team()/remove_member() -- a
-- blanket delete here could strand a team with no mentor) or the
-- Supabase auth.users row itself, which this client-side anon-key app
-- has no permission to remove; the account.html UI tells the user to
-- leave their team first and that full account removal goes through
-- the Contact link.
create or replace function public.delete_my_data()
returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.profiles where id = auth.uid();
  delete from public.season_data where user_id = auth.uid();
end;
$$;
grant execute on function public.delete_my_data() to authenticated;

-- ---- Budget and sponsor tracker (G2) ----
--
-- A team's fundraising goal for the season -- shown as a progress bar
-- against approved income. Lives on teams rather than a separate
-- row-per-team settings table since it's a single value, same
-- reasoning as team_data's "one JSONB column" comment above but even
-- more so here (one number).
alter table public.teams add column if not exists fundraising_goal numeric(10,2);

-- One row per income/expense entry. `status` drives the mentor-
-- approval workflow (G2: "students can view totals and propose
-- entries (mentor approves)") -- a pending entry is visible to the
-- whole team but excluded from totals until a mentor approves it, so
-- a student's rough guess can't silently skew the number everyone is
-- looking at.
create table if not exists public.budget_entries (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  entry_date date not null default current_date,
  type text not null check (type in ('income', 'expense')),
  category text not null,
  amount numeric(10,2) not null check (amount > 0),
  note text,
  status text not null default 'approved' check (status in ('pending', 'approved')),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.budget_entries enable row level security;

drop policy if exists "Team members can view their budget entries" on public.budget_entries;
create policy "Team members can view their budget entries"
  on public.budget_entries for select
  using (team_id = public.my_team_id());

-- A mentor's own insert always lands as "approved"; anyone else's
-- (a student) is only accepted as "pending" -- never a status they
-- chose themselves, so there's no client-side way to self-approve.
drop policy if exists "Team members can propose or record budget entries" on public.budget_entries;
create policy "Team members can propose or record budget entries"
  on public.budget_entries for insert
  with check (
    team_id = public.my_team_id()
    and created_by = auth.uid()
    and (status = 'pending' or public.is_mentor_of(team_id))
  );

drop policy if exists "Mentors can update budget entries" on public.budget_entries;
create policy "Mentors can update budget entries"
  on public.budget_entries for update
  using (public.is_mentor_of(team_id));

drop policy if exists "Mentors can delete budget entries" on public.budget_entries;
create policy "Mentors can delete budget entries"
  on public.budget_entries for delete
  using (public.is_mentor_of(team_id));

grant select, insert, update, delete on public.budget_entries to authenticated;
create index if not exists budget_entries_team_idx on public.budget_entries (team_id, entry_date desc);

-- Sponsor pipeline. Visible to the whole team (so students can see who
-- the team has already asked); only mentors edit it -- unlike budget
-- entries, there's no propose/approve path here (a sponsor ask is a
-- relationship a mentor owns, not a number a student estimates).
create table if not exists public.sponsors (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  name text not null,
  contact text,
  ask_amount numeric(10,2),
  status text not null default 'prospect' check (status in ('prospect', 'asked', 'committed', 'received', 'thanked')),
  next_step_date date,
  renewal_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.sponsors enable row level security;

drop policy if exists "Team members can view their sponsors" on public.sponsors;
create policy "Team members can view their sponsors"
  on public.sponsors for select
  using (team_id = public.my_team_id());

drop policy if exists "Mentors can manage sponsors" on public.sponsors;
create policy "Mentors can manage sponsors"
  on public.sponsors for all
  using (public.is_mentor_of(team_id))
  with check (public.is_mentor_of(team_id));

grant select, insert, update, delete on public.sponsors to authenticated;
create index if not exists sponsors_team_idx on public.sponsors (team_id, status);

create or replace function public.set_fundraising_goal(p_team_id uuid, p_goal numeric)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_mentor_of(p_team_id) then
    raise exception 'Only a mentor can set the fundraising goal.';
  end if;
  update public.teams set fundraising_goal = p_goal, updated_at = now() where id = p_team_id;
end;
$$;
grant execute on function public.set_fundraising_goal(uuid, numeric) to authenticated;

-- ---- Grant pipeline (G3) ----
--
-- grant_id is a text id from data/grants.json, not a foreign key --
-- that file is static site content, not a database table, so there's
-- nothing in Postgres to reference. One row per (team, grant) a team
-- has ever saved; open to every team member to manage (not mentor-
-- only), same as task assignment elsewhere in the app -- tracking an
-- application is collaborative, not an approval workflow like
-- budget_entries above.
create table if not exists public.saved_grants (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  grant_id text not null,
  stage text not null default 'interested' check (stage in ('interested', 'drafting', 'submitted', 'awarded', 'declined')),
  owner_user_id uuid references auth.users (id) on delete set null,
  notes text,
  submitted_at date,
  outcome text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (team_id, grant_id)
);

alter table public.saved_grants enable row level security;

drop policy if exists "Team members can view their saved grants" on public.saved_grants;
create policy "Team members can view their saved grants"
  on public.saved_grants for select
  using (team_id = public.my_team_id());

drop policy if exists "Team members can manage their saved grants" on public.saved_grants;
create policy "Team members can manage their saved grants"
  on public.saved_grants for all
  using (team_id = public.my_team_id())
  with check (team_id = public.my_team_id());

grant select, insert, update, delete on public.saved_grants to authenticated;
create index if not exists saved_grants_team_idx on public.saved_grants (team_id);

-- A saved grant the team has checked off as potential funding. No amount
-- lives here: grants don't award a set figure, so the amount is typed in
-- when one is approved and stored as a normal budget_entries row, which
-- keeps the student-pending/mentor-approves rule above. Deleting that entry
-- clears budget_entry_id, which puts the grant back to "potential".
alter table public.saved_grants add column if not exists on_budget boolean not null default false;
alter table public.saved_grants add column if not exists budget_entry_id uuid references public.budget_entries (id) on delete set null;

-- When a potential grant on the budget was marked approved or denied. The
-- budget page resets decisions from an earlier calendar year back to
-- potential on load (the logged transaction itself stays), since most
-- grants are re-applied for every season.
alter table public.saved_grants add column if not exists decided_at timestamptz;

-- ---- Reminders + calendar subscription feed (G4) ----
--
-- Both features need something running outside anyone's browser: the
-- feed has to answer a plain GET from Google/Apple Calendar even when
-- no one's signed in, and reminders have to fire on a schedule, not on
-- page load. Postgres/PostgREST alone can't do either, so this is
-- backed by two Supabase Edge Functions (supabase/functions/
-- calendar-feed and supabase/functions/send-reminders) that the site
-- owner deploys and schedules separately -- see
-- supabase/functions/README.md. Until that's done these tables fill up
-- but nothing reads them.
--
-- The tables below are deliberately dumb: js/season.js already knows
-- how to compute every assigned task's and tracked grant's real due
-- date (milestone pacing, custom tasks, Open Alliance, the grant
-- pipeline...), so rather than re-deriving all of that in a second
-- language on the server, the client just upserts the flattened result
-- here whenever it changes (see Team.syncDeadlines in js/team.js). The
-- Edge Functions then only ever read plain (team, item, date,
-- assignees) rows -- no calendar math lives in two places.
create extension if not exists pgcrypto;

-- One row per upcoming assigned task or tracked grant deadline. Full
-- replace per team on every client sync (not an incremental diff), so
-- a completed/removed/unassigned item just stops being upserted and
-- falls out on the next sync rather than needing an explicit delete.
create table if not exists public.team_deadlines (
  team_id uuid not null references public.teams (id) on delete cascade,
  item_key text not null,
  title text not null,
  due_date date not null,
  kind text not null check (kind in ('task', 'grant')),
  assignee_user_ids uuid[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (team_id, item_key)
);

create index if not exists team_deadlines_due_date_idx on public.team_deadlines (due_date);

alter table public.team_deadlines enable row level security;

drop policy if exists "Team members can view their team's deadlines" on public.team_deadlines;
create policy "Team members can view their team's deadlines"
  on public.team_deadlines for select
  using (team_id = public.my_team_id());

-- Open to every team member, same reasoning as saved_grants above --
-- assigning yourself a task is routine, not an approval workflow.
drop policy if exists "Team members can sync their team's deadlines" on public.team_deadlines;
create policy "Team members can sync their team's deadlines"
  on public.team_deadlines for all
  using (team_id = public.my_team_id())
  with check (team_id = public.my_team_id());

grant select, insert, update, delete on public.team_deadlines to authenticated;

-- A stable, unguessable token per team so the calendar-feed Edge
-- Function can authenticate a plain GET from a calendar app (which
-- sends no auth header at all) by URL alone, without exposing the
-- team's real primary key as the only thing standing in the way.
alter table public.teams add column if not exists calendar_feed_token text;
update public.teams set calendar_feed_token = encode(gen_random_bytes(16), 'hex') where calendar_feed_token is null;
alter table public.teams alter column calendar_feed_token set default encode(gen_random_bytes(16), 'hex');
alter table public.teams alter column calendar_feed_token set not null;
create unique index if not exists teams_calendar_feed_token_idx on public.teams (calendar_feed_token);

-- Per-user opt-out for the 14/7/1-day-before reminder emails
-- send-reminders sends -- default false (reminders on) per the spec,
-- so this only ever becomes true for someone who turned it off in
-- Account > Profile customization.
alter table public.profiles add column if not exists reminder_emails_opt_out boolean not null default false;

-- Bookkeeping for send-reminders only, so the same (user, item,
-- days-before) reminder is never emailed twice even if the function
-- runs more than once on the same day. No RLS policies on purpose --
-- this table is never read or written through the anon/authenticated
-- API, only by the Edge Function's service-role key, which bypasses
-- RLS entirely.
create table if not exists public.reminder_sent (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_key text not null,
  days_before int not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, item_key, days_before)
);
alter table public.reminder_sent enable row level security;

-- ---- Profile pictures ----
--
-- Uploaded profile pictures. The image itself lives in the public
-- `avatars` Storage bucket under `<user id>/...`; profiles.avatar_url
-- holds its public URL so the header and forum can show it without a
-- Storage round trip. Users without a team have no profiles row yet
-- (team_number is NOT NULL), so account.js also mirrors the URL into
-- auth metadata as `custom_avatar_url` -- the same fallback onboarding
-- uses for display_name/avatar_color. js/account.js downsizes every
-- upload to 256px JPEG client-side (which also strips EXIF/GPS), and the
-- bucket's own limits below reject anything else.
alter table public.profiles add column if not exists avatar_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Public bucket = anyone can read by URL; writes are limited to the
-- caller's own `<user id>/` folder.
drop policy if exists "Users can upload their own avatar" on storage.objects;
create policy "Users can upload their own avatar"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can update their own avatar" on storage.objects;
create policy "Users can update their own avatar"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can delete their own avatar" on storage.objects;
create policy "Users can delete their own avatar"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Listing is needed so account.js can find and remove old uploads.
drop policy if exists "Users can list their own avatars" on storage.objects;
create policy "Users can list their own avatars"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- The pre-launch developer reset tool (dev_allowlist +
-- dev_reset_my_account()) was removed. These drops clean it out of a
-- database that was provisioned while it still existed.
drop function if exists public.dev_reset_my_account();
drop table if exists public.dev_allowlist;

-- ---- Suggested grant criteria ----
--
-- Any signed-in user can suggest a criterion for a grant (grants live in
-- data/grants.json, so grant_id is just that file's id string). Nothing is
-- shown publicly until a site admin approves it. Admins review in the
-- "Criteria suggestions" queue at the top of grants.html.
create table if not exists public.grant_criteria_suggestions (
  id uuid primary key default gen_random_uuid(),
  grant_id text not null,
  criteria text not null check (char_length(criteria) between 3 and 500),
  source_url text,
  suggested_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.grant_criteria_suggestions enable row level security;

drop policy if exists "Anyone can read approved criteria" on public.grant_criteria_suggestions;
create policy "Anyone can read approved criteria"
  on public.grant_criteria_suggestions for select
  using (status = 'approved' or suggested_by = auth.uid() or public.is_site_admin());

drop policy if exists "Users can suggest criteria" on public.grant_criteria_suggestions;
create policy "Users can suggest criteria"
  on public.grant_criteria_suggestions for insert to authenticated
  with check (suggested_by = auth.uid() and status = 'pending');

drop policy if exists "Site admins can review criteria" on public.grant_criteria_suggestions;
create policy "Site admins can review criteria"
  on public.grant_criteria_suggestions for update
  using (public.is_site_admin());

drop policy if exists "Site admins can delete criteria" on public.grant_criteria_suggestions;
create policy "Site admins can delete criteria"
  on public.grant_criteria_suggestions for delete
  using (public.is_site_admin());

grant select, insert, update, delete on public.grant_criteria_suggestions to authenticated;
grant select on public.grant_criteria_suggestions to anon;
create index if not exists grant_criteria_status_idx on public.grant_criteria_suggestions (status, created_at desc);

-- ---- Forum length limits ----
--
-- Matches the maxlength attributes in forum.html, so the API can't be
-- used to store a post far larger than the form allows.
alter table public.forum_posts drop constraint if exists forum_posts_length_chk;
alter table public.forum_posts add constraint forum_posts_length_chk
  check (char_length(title) between 1 and 120 and char_length(body) between 1 and 10000) not valid;
alter table public.forum_replies drop constraint if exists forum_replies_length_chk;
alter table public.forum_replies add constraint forum_replies_length_chk
  check (char_length(body) between 1 and 10000) not valid;

-- ---- teams column access ----
--
-- Every team member can read their team row, but not join_code_mentor:
-- a student who could read it could leave and rejoin as a mentor. Kept at
-- the end of the file so it runs after every `add column` on teams above.
-- Mentors fetch the code through get_mentor_join_code() instead.
revoke select on public.teams from authenticated;
grant select (id, team_number, team_name, district, join_code_student, current_season_year,
              created_at, updated_at, fundraising_goal, calendar_feed_token)
  on public.teams to authenticated;

create or replace function public.get_mentor_join_code()
returns text
language sql stable security definer set search_path = public as $$
  select t.join_code_mentor from public.teams t
  where t.id = public.my_team_id() and public.is_mentor_of(t.id);
$$;
grant execute on function public.get_mentor_join_code() to authenticated;

-- ---- Forum bans ----
--
-- A site admin can ban an account from posting (Moderation queue ->
-- "Ban author" in forum.html). A banned user can still read the forum and
-- use the rest of the site; they just can't create threads or replies.
-- To lift a ban, delete the row here in the table editor.
create table if not exists public.forum_bans (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  reason text,
  banned_by uuid default auth.uid() references auth.users (id) on delete set null,
  banned_at timestamptz not null default now()
);
alter table public.forum_bans enable row level security;

drop policy if exists "Site admins can view forum bans" on public.forum_bans;
create policy "Site admins can view forum bans"
  on public.forum_bans for select
  using (public.is_site_admin());

drop policy if exists "Site admins can ban forum users" on public.forum_bans;
create policy "Site admins can ban forum users"
  on public.forum_bans for insert
  with check (public.is_site_admin());

drop policy if exists "Site admins can lift forum bans" on public.forum_bans;
create policy "Site admins can lift forum bans"
  on public.forum_bans for delete
  using (public.is_site_admin());

grant select, insert, delete on public.forum_bans to authenticated;

-- security definer so the posting policies below can check the ban list
-- even though ordinary users can't read forum_bans themselves.
create or replace function public.is_forum_banned()
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.forum_bans where user_id = auth.uid());
$$;
grant execute on function public.is_forum_banned() to authenticated;

-- Replaces the original insert policies near the top of this file.
drop policy if exists "Users can create their own forum posts" on public.forum_posts;
create policy "Users can create their own forum posts"
  on public.forum_posts for insert
  with check (auth.uid() = author_id and not public.is_forum_banned());

drop policy if exists "Users can create their own forum replies" on public.forum_replies;
create policy "Users can create their own forum replies"
  on public.forum_replies for insert
  with check (auth.uid() = author_id and not public.is_forum_banned());
