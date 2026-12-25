-- Community bulletin: members submit posts, leadership approves them, and an
-- approved post appears on the bulletin and is emailed to members.
--
-- Members work through row-level security. Column grants keep the fields that
-- record a decision (status aside, always reset to pending) out of their reach;
-- approvals, declines and removals are written by the server with the service role.

create table if not exists public.bulletin_posts (
  id                 uuid primary key default gen_random_uuid(),
  author_id          uuid not null references public.profiles on delete cascade,
  kind               text not null check (kind in ('study', 'research', 'opportunity', 'community')),
  title              text not null check (char_length(btrim(title)) between 1 and 120),
  body               text not null check (char_length(btrim(body)) between 1 and 4000),
  link_url           text check (link_url ~* '^https?://' and char_length(link_url) <= 500),
  who_can_join       text check (char_length(who_can_join) <= 200),
  time_needed        text check (char_length(time_needed) <= 200),
  ethics_approval    text check (char_length(ethics_approval) <= 200),
  -- Last day the post is useful. It leaves the bulletin the day after.
  closes_on          date,
  status             text not null default 'pending'
    check (status in ('pending', 'published', 'declined', 'removed')),
  review_note        text check (char_length(review_note) <= 1000),
  reviewed_by        uuid references public.profiles on delete set null,
  reviewed_at        timestamptz,
  published_at       timestamptz,
  -- Set once, so an edited post that is approved again never emails twice.
  broadcast_at       timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint bulletin_study_needs_ethics check (
    kind <> 'study' or char_length(btrim(coalesce(ethics_approval, ''))) > 0
  ),
  constraint bulletin_published_has_date check (status <> 'published' or published_at is not null)
);

create index if not exists bulletin_posts_published_idx
  on public.bulletin_posts (published_at desc) where status = 'published';
create index if not exists bulletin_posts_status_idx on public.bulletin_posts (status, created_at);
create index if not exists bulletin_posts_author_idx on public.bulletin_posts (author_id, created_at desc);
create index if not exists bulletin_posts_reviewed_by_idx on public.bulletin_posts (reviewed_by);

-- A member's "I'm interested" on a study. Shares their name and email with the author.
create table if not exists public.bulletin_interests (
  post_id    uuid not null references public.bulletin_posts on delete cascade,
  user_id    uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists bulletin_interests_user_idx on public.bulletin_interests (user_id);

create table if not exists public.bulletin_reports (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.bulletin_posts on delete cascade,
  reporter_id uuid not null references public.profiles on delete cascade,
  reason      text not null check (reason in ('substances', 'unsafe', 'harassment', 'spam', 'other')),
  created_at  timestamptz not null default now(),
  resolved_at timestamptz,
  unique (post_id, reporter_id)
);
create index if not exists bulletin_reports_open_idx on public.bulletin_reports (post_id) where resolved_at is null;
create index if not exists bulletin_reports_reporter_idx on public.bulletin_reports (reporter_id);

-- Which kinds a member gets by email. No row means all of them.
create table if not exists public.bulletin_email_preferences (
  user_id    uuid primary key references public.profiles on delete cascade,
  kinds      text[] not null default '{study,research,opportunity,community}'
    check (kinds <@ array['study', 'research', 'opportunity', 'community']),
  updated_at timestamptz not null default now()
);

alter table public.bulletin_posts enable row level security;
alter table public.bulletin_interests enable row level security;
alter table public.bulletin_reports enable row level security;
alter table public.bulletin_email_preferences enable row level security;

revoke all on public.bulletin_posts, public.bulletin_interests, public.bulletin_reports,
  public.bulletin_email_preferences from anon, authenticated, public;
grant all on public.bulletin_posts, public.bulletin_interests, public.bulletin_reports,
  public.bulletin_email_preferences to service_role;

grant select, delete on public.bulletin_posts to authenticated;
grant insert (author_id, kind, title, body, link_url, who_can_join, time_needed, ethics_approval, closes_on)
  on public.bulletin_posts to authenticated;
grant update (kind, title, body, link_url, who_can_join, time_needed, ethics_approval, closes_on, status, updated_at)
  on public.bulletin_posts to authenticated;
grant select, insert, delete on public.bulletin_interests to authenticated;
grant insert (post_id, reporter_id, reason) on public.bulletin_reports to authenticated;
grant select on public.bulletin_reports to authenticated;
grant select, insert, update on public.bulletin_email_preferences to authenticated;

drop policy if exists "Members read published posts and their own" on public.bulletin_posts;
create policy "Members read published posts and their own" on public.bulletin_posts
  for select to authenticated
  using (status = 'published' or author_id = (select auth.uid()));

drop policy if exists "Members submit their own posts" on public.bulletin_posts;
create policy "Members submit their own posts" on public.bulletin_posts
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and not coalesce(p.is_banned, false)
    )
  );

-- Any edit sends the post back for review. Removed posts stay removed.
drop policy if exists "Authors edit their own posts" on public.bulletin_posts;
create policy "Authors edit their own posts" on public.bulletin_posts
  for update to authenticated
  using (author_id = (select auth.uid()) and status <> 'removed')
  with check (author_id = (select auth.uid()) and status = 'pending');

drop policy if exists "Authors delete their own posts" on public.bulletin_posts;
create policy "Authors delete their own posts" on public.bulletin_posts
  for delete to authenticated
  using (author_id = (select auth.uid()));

drop policy if exists "Members and authors read interest" on public.bulletin_interests;
create policy "Members and authors read interest" on public.bulletin_interests
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.bulletin_posts p
      where p.id = post_id and p.author_id = (select auth.uid())
    )
  );

drop policy if exists "Members register interest in studies" on public.bulletin_interests;
create policy "Members register interest in studies" on public.bulletin_interests
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.bulletin_posts p
      where p.id = post_id and p.kind = 'study' and p.status = 'published'
        and p.author_id <> (select auth.uid())
    )
  );

drop policy if exists "Members withdraw interest" on public.bulletin_interests;
create policy "Members withdraw interest" on public.bulletin_interests
  for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Members read their own reports" on public.bulletin_reports;
create policy "Members read their own reports" on public.bulletin_reports
  for select to authenticated
  using (reporter_id = (select auth.uid()));

drop policy if exists "Members report published posts" on public.bulletin_reports;
create policy "Members report published posts" on public.bulletin_reports
  for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and exists (select 1 from public.bulletin_posts p where p.id = post_id and p.status = 'published')
  );

drop policy if exists "Members manage their bulletin emails" on public.bulletin_email_preferences;
create policy "Members manage their bulletin emails" on public.bulletin_email_preferences
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Bulletin emails share the existing delivery ledger. The two constraints are
-- rebuilt with every kind the app sends, including the conference kinds from
-- 20260827203009, which production was missing on Dec 25, 2026.
alter table public.member_notification_deliveries
  add column if not exists conference_id uuid references public.conferences on delete cascade,
  add column if not exists source_key text,
  add column if not exists bulletin_post_id uuid references public.bulletin_posts on delete cascade;

create index if not exists member_notification_deliveries_bulletin_idx
  on public.member_notification_deliveries (bulletin_post_id, kind);

alter table public.member_notification_deliveries
  drop constraint if exists member_notification_deliveries_kind_check;
alter table public.member_notification_deliveries
  add constraint member_notification_deliveries_kind_check check (kind in (
    'new_event', 'event_registration_reminder',
    'new_conference', 'conference_meetup_added', 'conference_discount_added',
    'connection_request_received', 'connection_request_accepted',
    'bulletin_post', 'bulletin_post_approved', 'bulletin_post_declined', 'bulletin_interest'
  ));

alter table public.member_notification_deliveries
  drop constraint if exists member_notification_source_check;
alter table public.member_notification_deliveries
  add constraint member_notification_source_check check (
    (kind in ('new_event', 'event_registration_reminder')
      and event_id is not null and conference_id is null and connection_id is null
      and bulletin_post_id is null and actor_user_id is null and source_key is null)
    or (kind = 'new_conference'
      and conference_id is not null and event_id is null and connection_id is null
      and bulletin_post_id is null and actor_user_id is null and source_key is null)
    or (kind in ('conference_meetup_added', 'conference_discount_added')
      and conference_id is not null and event_id is null and connection_id is null
      and bulletin_post_id is null and actor_user_id is null and source_key is not null)
    or (kind in ('connection_request_received', 'connection_request_accepted')
      and connection_id is not null and actor_user_id is not null and event_id is null
      and conference_id is null and bulletin_post_id is null and source_key is null)
    or (kind in ('bulletin_post', 'bulletin_post_approved', 'bulletin_post_declined')
      and bulletin_post_id is not null and event_id is null and conference_id is null
      and connection_id is null and actor_user_id is null and source_key is null)
    or (kind = 'bulletin_interest'
      and bulletin_post_id is not null and actor_user_id is not null and event_id is null
      and conference_id is null and connection_id is null and source_key is null)
  );
