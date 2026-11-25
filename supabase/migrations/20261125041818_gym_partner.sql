begin;
create table gym_private.partner_invites (
  owner_id uuid primary key references auth.users on delete cascade,
  digest bytea not null unique,
  expires timestamptz not null
);
create table gym_private.partnerships (
  id uuid primary key default gen_random_uuid(),
  first_user uuid not null references auth.users on delete cascade,
  second_user uuid not null references auth.users on delete cascade,
  started timestamptz not null default clock_timestamp(),
  check (first_user <> second_user)
);
create table gym_private.partner_members (
  user_id uuid primary key references auth.users on delete cascade,
  pair_id uuid not null references gym_private.partnerships on delete cascade
);
create table gym_private.partner_alerts (
  pair_id uuid not null references gym_private.partnerships on delete cascade,
  sender uuid not null,
  workout uuid not null,
  seen boolean not null default false,
  primary key(pair_id,sender,workout)
);
alter table gym_private.partner_invites enable row level security;
alter table gym_private.partnerships enable row level security;
alter table gym_private.partner_members enable row level security;
alter table gym_private.partner_alerts enable row level security;

-- These private tables have no client grants. The RPCs derive identity from
-- the authenticated session. Raw training_records retain their owner-only RLS.
create function public.partner_connection(action text, code text default '', expected_pair uuid default null)
returns text language plpgsql security definer set search_path='' as $$
declare
  me uuid := auth.uid();
  inviter uuid;
  pair uuid;
  token text;
begin
  if me is null then raise exception 'Sign in to manage a partnership'; end if;
  -- Serialize short connection changes, including competing reciprocal invitations.
  lock table gym_private.partner_invites in share row exclusive mode;
  select pair_id into pair from gym_private.partner_members where user_id=me;
  if action='disconnect' then
    delete from gym_private.partnerships where id=pair and id=expected_pair;
    return null;
  end if;
  if pair is not null then raise exception 'Disconnect your current partner first'; end if;
  if action='invite' then
    token := replace(gen_random_uuid()::text,'-','');
    insert into gym_private.partner_invites values(me,sha256(convert_to(token,'UTF8')),clock_timestamp()+interval '15 minutes')
    on conflict(owner_id) do update set digest=excluded.digest, expires=excluded.expires;
    return token;
  elsif action='join' then
    select owner_id into inviter from gym_private.partner_invites
      where digest=sha256(convert_to(lower(trim(code)),'UTF8')) and expires>clock_timestamp();
    if inviter is null or inviter=me then raise exception 'Invite unavailable'; end if;
    insert into gym_private.partnerships(first_user,second_user) values(inviter,me) returning id into pair;
    insert into gym_private.partner_members values(inviter,pair),(me,pair);
    delete from gym_private.partner_invites where owner_id in (me,inviter);
    return pair::text;
  end if;
  raise exception 'Unknown connection action';
end $$;

create function public.partner_status() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('pair',m.pair_id,'unread',(
   select count(*) from gym_private.partner_alerts a join public.training_records r
   on r.owner_id=a.sender and r.kind='session' and r.id=a.workout and not r.deleted and r.completion_date is not null
   where a.pair_id=m.pair_id and a.sender<>m.user_id and not a.seen
 )) from gym_private.partner_members m where m.user_id=auth.uid()
$$;

create function public.partner_notify(expected_pair uuid, workout_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare me uuid := auth.uid(); began timestamptz;
begin
 select p.started into began from gym_private.partnerships p join gym_private.partner_members m on m.pair_id=p.id
 where p.id=expected_pair and m.user_id=me for key share of p;
 if began is null then return false; end if;
 insert into gym_private.partner_alerts(pair_id,sender,workout)
 select expected_pair,me,r.id from public.training_records r
 where r.owner_id=me and r.kind='session' and not r.deleted and r.id=workout_id and r.completion_date is not null
 and (r.payload->>'end')::timestamptz>=began on conflict do nothing;
 return true;
end $$;

create function public.partner_read(expected_pair uuid, workout_ids uuid[]) returns void
language sql security definer set search_path='' as $$
 update gym_private.partner_alerts a set seen=true where a.pair_id=expected_pair and a.sender<>auth.uid()
 and a.workout=any(workout_ids) and exists(select from gym_private.partner_members m where m.pair_id=a.pair_id and m.user_id=auth.uid())
$$;

create function public.partner_dashboard(page_number integer default 0) returns jsonb
language sql stable security definer set search_path='' set timezone='UTC' as $$
 with membership as (
   select p.id,p.started,m.user_id me,case when p.first_user=m.user_id then p.second_user else p.first_user end peer
   from gym_private.partner_members m join gym_private.partnerships p on p.id=m.pair_id where m.user_id=auth.uid()
 ), completed as (
   select r.owner_id,r.id,(r.payload->>'end')::timestamptz ended
   from public.training_records r,membership m where r.owner_id in (m.me,m.peer)
   and r.kind='session' and not r.deleted and r.completion_date is not null
 ), attendance as (
   select owner_id,ended::date as day from completed,membership where ended between started and now() group by 1,2
 ), shared as (
   select day from attendance group by day having count(*)=2
 ), runs as (
   select count(*) days,max(day) last_day from
   (select day,day-(row_number() over(order by day))::int grp from shared) d group by grp
 ), history as (
   select c.id,c.ended from completed c,membership m where c.owner_id=m.peer
   order by c.ended desc,c.id limit 20 offset (greatest(page_number,0)::bigint*20)
 )
 select jsonb_build_object('pair',m.id,'me',split_part(u.email,'@',1),'partner',split_part(v.email,'@',1),
 'mineToday',exists(select from attendance where owner_id=m.me and day=current_date),
 'partnerToday',exists(select from attendance where owner_id=m.peer and day=current_date),
 'current',coalesce((select max(days) from runs where last_day>=current_date-1),0),
 'longest',coalesce((select max(days) from runs),0),
 'history',coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'name',r.payload->>'name','end',h.ended,
 'duration',extract(epoch from h.ended-(r.payload->>'start')::timestamptz),
 'blocks',(select coalesce(jsonb_agg(jsonb_build_object('name',b->>'name','sets',sets.items) order by pos),'[]')
   from jsonb_array_elements(r.payload->'blocks') with ordinality block(b,pos)
   cross join lateral (select jsonb_agg(jsonb_build_object('kg',s#>'{actual,kg}','reps',s#>'{actual,reps}',
   'seconds',s#>'{actual,seconds}') order by n) items from jsonb_array_elements(b->'sets') with ordinality sets(s,n)
   where s->'done'='true') sets where sets.items is not null)) order by h.ended desc,h.id)
   from history h join public.training_records r on r.id=h.id and r.owner_id=m.peer and r.kind='session'),'[]'),
 'alerts',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',r.payload->>'name','end',c.ended,'seen',a.seen) order by c.ended desc)
 from gym_private.partner_alerts a join completed c on c.id=a.workout and c.owner_id=a.sender
 join public.training_records r on r.owner_id=c.owner_id and r.kind='session' and r.id=c.id
 where a.pair_id=m.id and a.sender=m.peer),'[]'))
 from membership m join auth.users u on u.id=m.me join auth.users v on v.id=m.peer
$$;
revoke all on function public.partner_connection(text,text,uuid),public.partner_status(),public.partner_dashboard(integer),public.partner_notify(uuid,uuid),public.partner_read(uuid,uuid[]) from public,anon,authenticated;
grant execute on function public.partner_connection(text,text,uuid),public.partner_status(),public.partner_dashboard(integer),public.partner_notify(uuid,uuid),public.partner_read(uuid,uuid[]) to authenticated;
commit;
