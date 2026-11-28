-- Guest RSVP for every event by default, plus post-event emails.
--
-- 1. New events accept guest RSVPs unless an admin turns it off, and upcoming
--    events that can take portal RSVPs are switched on now.
-- 2. After an event everyone who RSVP'd gets a "Thanks for joining" email that
--    asks for feedback (members through event_email_deliveries, guests through
--    guest_event_email_deliveries). Guests also get one Join IPN follow-up
--    three days later, which stops if they register or unsubscribe.

alter table public.events alter column guest_rsvp_enabled set default true;

update public.events
   set guest_rsvp_enabled = true
 where guest_rsvp_enabled = false
   and status = 'published'
   and not is_recording
   and not coalesce(requires_verified_ticket, false)
   and nullif(registration_url, '') is null
   and coalesce(ends_at, starts_at) > now();

-- Member post-event email.
alter table public.event_email_deliveries drop constraint if exists event_email_deliveries_kind_check;
alter table public.event_email_deliveries add constraint event_email_deliveries_kind_check
  check (kind in ('rsvp_confirmation', 'reminder_24h', 'reminder_1h', 'post_event_thanks'));

-- Guest post-event emails. membership_invitation stays valid for rows queued earlier.
alter table public.guest_event_email_deliveries drop constraint if exists guest_event_email_deliveries_kind_check;
alter table public.guest_event_email_deliveries add constraint guest_event_email_deliveries_kind_check
  check (kind in ('rsvp_confirmation', 'reminder_24h', 'reminder_1h', 'membership_invitation',
                  'post_event_thanks', 'membership_followup'));

-- Unsubscribing stops follow-ups without cancelling the RSVP.
alter table public.guest_event_registrations add column if not exists unsubscribed_at timestamptz;
update public.guest_event_registrations
   set unsubscribed_at = coalesce(unsubscribed_at, now())
 where consent_at is not null and not marketing_opt_in;

create or replace function public.register_guest_event(p_event_id uuid,p_first_name text,p_last_name text,p_email text,p_opt_in boolean)
returns uuid language plpgsql security definer set search_path=public as $$
declare e public.events; r uuid; t timestamptz := now(); ends timestamptz;
begin
 select * into e from events where id=p_event_id for share;
 if not found or not e.guest_rsvp_enabled or e.status <> 'published' or e.is_recording
   or coalesce(e.requires_verified_ticket,false) or nullif(e.registration_url,'') is not null
   or coalesce(e.ends_at,e.starts_at) <= t then raise exception 'Event unavailable'; end if;
 -- A signed-out existing attendee receives the same public result, without a second RSVP.
 if exists(select 1 from event_registrations er join auth.users u on u.id=er.user_id
   where er.event_id=p_event_id and lower(u.email)=lower(trim(p_email)) and u.email_confirmed_at is not null)
 then return null; end if;
 insert into guest_event_registrations(event_id,first_name,last_name,email,marketing_opt_in,consent_at)
 values(p_event_id,p_first_name,p_last_name,lower(trim(p_email)),p_opt_in,case when p_opt_in then t end)
 on conflict(event_id,email) where cancelled_at is null do nothing returning id into r;
 if r is null then
   select id into r from guest_event_registrations where event_id=p_event_id and email=lower(trim(p_email)) and cancelled_at is null;
   return r; -- Preserve original name, consent and delivery history on duplicate submissions.
 end if;
 ends := coalesce(e.ends_at,e.starts_at);
 insert into guest_event_email_deliveries(registration_id,kind,due_at) values(r,'rsvp_confirmation',t);
 if e.starts_at-interval '24 hours' > t then
   insert into guest_event_email_deliveries(registration_id,kind,due_at) values(r,'reminder_24h',e.starts_at-interval '24 hours');
 end if;
 if e.starts_at-interval '1 hour' > t then
   insert into guest_event_email_deliveries(registration_id,kind,due_at) values(r,'reminder_1h',e.starts_at-interval '1 hour');
 end if;
 insert into guest_event_email_deliveries(registration_id,kind,due_at) values(r,'post_event_thanks',ends);
 insert into guest_event_email_deliveries(registration_id,kind,due_at) values(r,'membership_followup',ends+interval '3 days');
 return r;
end $$;
revoke all on function public.register_guest_event(uuid,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.register_guest_event(uuid,text,text,text,boolean) to service_role;

-- Queue the post-event emails for guests already registered for upcoming events,
-- and retire their older opt-in invitation, which the thank-you now replaces.
insert into public.guest_event_email_deliveries(registration_id,kind,due_at)
select g.id, k.kind, coalesce(e.ends_at,e.starts_at) + k.delay
  from public.guest_event_registrations g
  join public.events e on e.id = g.event_id
 cross join (values ('post_event_thanks', interval '0'), ('membership_followup', interval '3 days')) as k(kind, delay)
 where g.cancelled_at is null
   and coalesce(e.ends_at,e.starts_at) > now()
on conflict (registration_id,kind) do nothing;

update public.guest_event_email_deliveries d
   set status = 'skipped', last_error = 'Replaced by the post-event thank-you'
  from public.guest_event_registrations g
  join public.events e on e.id = g.event_id
 where d.registration_id = g.id
   and d.kind = 'membership_invitation'
   and d.status = 'pending'
   and coalesce(e.ends_at,e.starts_at) > now();

create or replace function public.update_guest_event_preference(p_id uuid,p_action text)
returns void language plpgsql security invoker set search_path=public as $$
declare g public.guest_event_registrations;
begin
 if p_action not in ('cancel','unsubscribe') then raise exception 'Invalid preference'; end if;
 select * into g from guest_event_registrations where id=p_id for update;
 if not found then raise exception 'Registration not found'; end if;
 update guest_event_registrations set marketing_opt_in=false,
   unsubscribed_at=case when p_action='unsubscribe' then coalesce(unsubscribed_at,now()) else unsubscribed_at end,
   cancelled_at=case when p_action='cancel' then coalesce(cancelled_at,now()) else cancelled_at end
 where id=p_id;
 if p_action='cancel' and g.converted_user_id is not null then
   delete from event_registrations where event_id=g.event_id and user_id=g.converted_user_id;
 end if;
end $$;
revoke all on function public.update_guest_event_preference(uuid,text) from public,anon,authenticated;
grant execute on function public.update_guest_event_preference(uuid,text) to service_role;
