begin;

alter table gym_private.partnerships
  add column zone text not null default 'Asia/Manila',
  add column goal integer check(goal between 1 and 7),
  add column proposed integer check(proposed between 1 and 7),
  add column proposer uuid;

create table gym_private.routine_offers (
  id uuid primary key default gen_random_uuid(),
  pair_id uuid not null references gym_private.partnerships on delete cascade,
  sender uuid not null, source_id uuid not null, source_revision bigint not null,
  snapshot jsonb not null, state text not null default 'pending' check(state in ('pending','accepted','declined')),
  sent timestamptz not null default now(), seen boolean not null default false,
  unique(pair_id,sender,source_id,source_revision)
);
create table gym_private.workout_reactions (
  id uuid primary key default gen_random_uuid(),
  pair_id uuid not null references gym_private.partnerships on delete cascade,
  sender uuid not null, workout uuid not null,
  emoji text not null check(emoji in ('heart','fire','applause')),
  sent timestamptz not null default now(), seen boolean not null default false,
  unique(pair_id,sender,workout)
);
alter table gym_private.routine_offers enable row level security;
alter table gym_private.workout_reactions enable row level security;

-- Only an authenticated download may read the currently paired account's avatar.
create function gym_private.partner_avatar_path() returns text
language sql stable security definer set search_path='' as $$
 select peer.user_id::text||'/avatar.jpg' from gym_private.partner_members me
 join gym_private.partner_members peer on peer.pair_id=me.pair_id and peer.user_id<>me.user_id
 where me.user_id=auth.uid()
$$;
revoke all on function gym_private.partner_avatar_path() from public,anon,authenticated;
grant execute on function gym_private.partner_avatar_path() to authenticated;
create policy partner_avatar_download on storage.objects for select to authenticated using (
 bucket_id='profile-pictures' and storage.allow_only_operation('storage.object.get_authenticated')
 and name=(select gym_private.partner_avatar_path())
);

-- Build a recipient-owned plan from an allowlist. Private custom exercises
-- become independent minimal definitions at acceptance, without private metadata.
create function gym_private.shared_plan(plan jsonb) returns jsonb language plpgsql set search_path='' as $$
declare b jsonb; blocks jsonb:='[]'; sets jsonb; mapping jsonb:='{}'; ex uuid; original text;
begin
 for b in select value from jsonb_array_elements(plan->'blocks') loop
   original:=b->>'exerciseId'; ex:=original::uuid;
   if not exists(select from public.catalog_ids where id=ex) then
     ex:=coalesce((mapping->>original)::uuid,gen_random_uuid());
     mapping:=mapping||jsonb_build_object(original,ex);
   end if;
   select coalesce(jsonb_agg(jsonb_build_object('id',gen_random_uuid(),'done',false,
     'actual',jsonb_build_object('kg',null,'reps',null,'seconds',null),
     'target',jsonb_build_object('kg',s#>'{target,kg}','reps',s#>'{target,reps}','seconds',s#>'{target,seconds}')) order by n),'[]')
   into sets from jsonb_array_elements(b->'sets') with ordinality items(s,n);
   blocks:=blocks||jsonb_build_object('id',gen_random_uuid(),'exerciseId',ex,'name',b->>'name','type',b->>'type',
     'rest',b->'rest','notes','','sets',sets);
 end loop;
 return jsonb_build_object('name',plan->>'name','notes','','blocks',blocks,'muscles','[]'::jsonb,'equipment','[]'::jsonb);
end $$;
revoke all on function gym_private.shared_plan(jsonb) from public,anon,authenticated;

create function public.partner_action(expected_pair uuid, action text, item uuid default null, setting text default null)
returns void language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); p gym_private.partnerships; peer uuid; offer gym_private.routine_offers;
 r public.training_records; b jsonb; ex uuid; target integer;
begin
 -- Lock this relationship through the write, including accept vs disconnect.
 select * into p from gym_private.partnerships where id=expected_pair and me in(first_user,second_user) for update;
 if not found then raise exception 'Partnership is no longer active'; end if;
 peer:=case when p.first_user=me then p.second_user else p.first_user end;
 case action
 when 'timezone' then
   if not exists(select from pg_timezone_names where name=setting) then raise exception 'Choose a valid timezone'; end if;
   update gym_private.partnerships set zone=setting where id=p.id;
 when 'propose' then
   target:=setting::integer;
   if target is null or target not between 1 and 7 then raise exception 'Choose 1 to 7 workout days'; end if;
   update gym_private.partnerships set proposed=target,proposer=me where id=p.id;
 when 'agree','decline_goal' then
   if p.proposer is distinct from peer or p.proposed is distinct from setting::integer or p.proposed is null then
     raise exception 'Goal proposal changed. Refresh to review it'; end if;
   update gym_private.partnerships set goal=case when action='agree' then proposed else goal end, proposed=null,proposer=null where id=p.id;
 when 'send' then
   select * into r from public.training_records where owner_id=me and kind='routine' and id=item and not deleted;
   if not found or r.revision is distinct from setting::bigint then raise exception 'Synchronize the routine before sharing'; end if;
   insert into gym_private.routine_offers(pair_id,sender,source_id,source_revision,snapshot)
   values(p.id,me,item,r.revision,gym_private.shared_plan(r.payload)) on conflict do nothing;
 when 'accept','decline' then
   select * into offer from gym_private.routine_offers where id=item and pair_id=p.id and sender=peer;
   if not found then raise exception 'Routine offer unavailable'; end if;
   if offer.state<>'pending' then return; end if;
   if action='accept' then
     for b in select distinct on (value->>'exerciseId') value from jsonb_array_elements(offer.snapshot->'blocks') loop
       ex:=(b->>'exerciseId')::uuid;
       if not exists(select from public.catalog_ids where id=ex) then
         perform public.apply_training_operation(gen_random_uuid(),'custom',ex,0,jsonb_build_object('id',ex,'name',b->>'name',
           'type',b->>'type','equipment','Unspecified','movement','Unspecified','primary','[]'::jsonb,'secondary','[]'::jsonb,
           'aliases','[]'::jsonb,'instructions','[]'::jsonb,'source','Personal','license','Private','media',null),false);
       end if;
     end loop;
     perform public.apply_training_operation(gen_random_uuid(),'routine',gen_random_uuid(),0,offer.snapshot,false);
   end if;
   update gym_private.routine_offers set state=case when action='accept' then 'accepted' else 'declined' end,seen=true where id=offer.id;
 when 'react' then
   if not exists(select from public.training_records where owner_id=peer and kind='session' and id=item and not deleted and completion_date is not null) then
     raise exception 'Completed workout unavailable'; end if;
   if setting is null then delete from gym_private.workout_reactions where pair_id=p.id and sender=me and workout=item;
   else
     insert into gym_private.workout_reactions(pair_id,sender,workout,emoji) values(p.id,me,item,setting)
     on conflict(pair_id,sender,workout) do update set emoji=excluded.emoji,sent=now(),seen=false
       where gym_private.workout_reactions.emoji<>excluded.emoji;
   end if;
 when 'read' then
   update gym_private.routine_offers set seen=true where pair_id=p.id and sender=peer and id=item;
   update gym_private.workout_reactions set seen=true where pair_id=p.id and sender=peer and id=item;
 else raise exception 'Unknown partner action';
 end case;
end $$;
revoke all on function public.partner_action(uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.partner_action(uuid,text,uuid,text) to authenticated;


create function gym_private.social_inbox(pair uuid, recipient uuid)
returns table(id uuid, kind text,name text, sent timestamptz,seen boolean, state text)
language sql stable set search_path='' as $$
 select o.id,'routine',o.snapshot->>'name',o.sent,o.seen,o.state from gym_private.routine_offers o
 where o.pair_id=pair and o.sender<>recipient
 union all
 select a.id,'reaction',w.payload->>'name',a.sent,a.seen,a.emoji from gym_private.workout_reactions a
 join public.training_records w on w.kind='session' and w.owner_id=recipient and w.id=a.workout and not w.deleted and w.completion_date is not null
 where a.pair_id=pair and a.sender<>recipient
$$;
revoke all on function gym_private.social_inbox(uuid,uuid) from public,anon,authenticated;
create or replace function public.partner_status() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('pair',m.pair_id,'unread',(
   select count(*) from gym_private.partner_alerts a join public.training_records r
   on r.owner_id=a.sender and r.kind='session' and r.id=a.workout and not r.deleted and r.completion_date is not null
   where a.pair_id=m.pair_id and a.sender<>m.user_id and not a.seen
 ) + (select count(*) from gym_private.social_inbox(m.pair_id,m.user_id) where not seen)) from gym_private.partner_members m where m.user_id=auth.uid()
$$;

create or replace function public.partner_dashboard(page_number integer default 0) returns jsonb
language sql stable security definer set search_path='' set timezone='UTC' as $$
 with membership as (
   select p.id,p.started,p.zone,p.goal,p.proposed,p.proposer,(now() at time zone p.zone)::date today,m.user_id me,case when p.first_user=m.user_id then p.second_user else p.first_user end peer
   from gym_private.partner_members m join gym_private.partnerships p on p.id=m.pair_id where m.user_id=auth.uid()
 ), completed as (
   select r.owner_id,r.id,(r.payload->>'end')::timestamptz ended
   from public.training_records r,membership m where r.owner_id in (m.me,m.peer)
   and r.kind='session' and not r.deleted and r.completion_date is not null
 ), attendance as (
   select owner_id,(ended at time zone zone)::date as day from completed,membership where ended between started and now() group by 1,2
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
 'zone',m.zone,'meId',m.me,'peerId',m.peer,'partnerKg',public.partner_current_weight(),
 'myPhoto',(select updated_at from storage.objects where bucket_id='profile-pictures' and name=m.me::text||'/avatar.jpg'),
 'peerPhoto',(select updated_at from storage.objects where bucket_id='profile-pictures' and name=m.peer::text||'/avatar.jpg'),
 'myKg',(select r.payload->'kg' from public.body_records r where r.owner_id=m.me and r.kind='weight' and not r.deleted and exists(select from gym_private.weight_visibility v where v.owner_id=m.me and v.visible) order by r.payload->>'day' desc,r.payload->>'recorded' desc,r.id desc limit 1),
 'goal',m.goal,'proposed',m.proposed,'myProposal',coalesce(m.proposer=m.me,false),
 'myDays',(select count(*) from attendance where owner_id=m.me and day>=date_trunc('week',m.today::timestamp)::date),
 'peerDays',(select count(*) from attendance where owner_id=m.peer and day>=date_trunc('week',m.today::timestamp)::date),
 'inbox',coalesce((select jsonb_agg(to_jsonb(i) order by i.sent desc,i.id) from gym_private.social_inbox(m.id,m.me) i),'[]'),
 'mineToday',exists(select from attendance where owner_id=m.me and day=m.today),
 'partnerToday',exists(select from attendance where owner_id=m.peer and day=m.today),
 'current',coalesce((select max(days) from runs where last_day>=m.today-1),0),
 'longest',coalesce((select max(days) from runs),0),
 'history',coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'name',r.payload->>'name','end',h.ended,
 'reaction',(select a.emoji from gym_private.workout_reactions a where a.pair_id=m.id and a.sender=m.me and a.workout=h.id),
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
commit;
