begin;
-- Separate records keep older app versions from pulling unfamiliar payloads.
create table public.body_records(
 owner_id uuid not null references auth.users on delete cascade,
 kind text not null check(kind in ('body','weight')),
 id uuid not null, payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<4096),
 revision bigint not null check(revision>0), deleted boolean not null,
 primary key(owner_id,kind,id),
 check(kind<>'body' or owner_id=id),
 check(kind<>'weight' or (payload ?& array['kg','day','recorded'] and jsonb_typeof(payload->'kg')='number'
 and jsonb_typeof(payload->'day')='string' and jsonb_typeof(payload->'recorded')='string' and (payload->>'kg')::numeric between 1 and 650 and gym_private.day_ok(payload->>'day')
 and gym_private.day_ok(left(payload->>'recorded',10)) and (payload->>'recorded') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]+)?Z$'))
);
alter table public.body_records enable row level security;
revoke all on public.body_records from public,anon,authenticated;
grant select on public.body_records to authenticated;
create policy body_read on public.body_records for select to authenticated using(owner_id=(select auth.uid()));
create view public.account_sync_records with (security_invoker=true) as
 select owner_id,kind,id,payload,revision,deleted from public.training_records
 union all select owner_id,kind,id,payload,revision,deleted from public.body_records;
revoke all on public.account_sync_records from public,anon,authenticated;
grant select on public.account_sync_records to authenticated;

create function public.apply_body_operation(op uuid,entity_kind text,entity_id uuid,expected_revision bigint,body jsonb,is_deleted boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();receipt gym_private.receipts;r public.body_records;n bigint;
begin
 if u is null then raise exception 'Sign in required';end if;
 perform gym_private.require(entity_kind in ('body','weight') and expected_revision>=0,'body operation');
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 select * into receipt from gym_private.receipts where owner_id=u and operation=op;
 if found then
 perform gym_private.require(receipt.kind=entity_kind and receipt.id=entity_id,'operation identity');
 return jsonb_build_object('revision',receipt.revision); end if;
 select * into r from public.body_records where owner_id=u and kind=entity_kind and id=entity_id;
 if coalesce(r.revision,0)<>expected_revision then return jsonb_build_object('conflict',to_jsonb(r));end if;
 if entity_kind='body' then
 perform gym_private.require(body ?& array['cm','age','sex','activity','mode','targets'] and
 (body->>'cm' is null or (jsonb_typeof(body->'cm')='number' and (body->>'cm')::numeric between 50 and 260)) and
 (body->>'age' is null or (gym_private.positive(body->'age',true,110) and (body->>'age')::numeric>=18)) and
 (body->>'sex' is null or body->>'sex' in ('female','male')) and
 (body->>'activity' is null or body->>'activity' in ('sedentary','light','moderate','very')) and
 body->>'mode' in ('skip','estimate','manual') and jsonb_typeof(body->'targets')='array' and jsonb_array_length(body->'targets')=3 and
 not exists(select from jsonb_array_elements(body->'targets') v where v<>'null' and
 (not gym_private.positive(v,true,4500) or (v::text)::numeric<1500)), 'calculator settings');
 end if;
 n:=expected_revision+1;
 insert into public.body_records values(u,entity_kind,entity_id,body,n,is_deleted)
 on conflict(owner_id,kind,id) do update set payload=excluded.payload,revision=excluded.revision,deleted=excluded.deleted;
 insert into gym_private.receipts values(u,op,entity_kind,entity_id,n);
 return jsonb_build_object('revision',n);
end $$;

create table gym_private.weight_visibility(owner_id uuid primary key references auth.users on delete cascade, visible boolean not null);
alter table gym_private.weight_visibility enable row level security;
create function public.weight_visibility(setting boolean default null) returns boolean language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if me is null then raise exception 'Sign in required';end if;
 if setting is not null then insert into gym_private.weight_visibility values(me,setting)
 on conflict(owner_id) do update set visible=excluded.visible;end if;
 return exists(select from gym_private.weight_visibility where owner_id=me and visible);
end $$;
create function public.partner_current_weight() returns numeric language sql stable security definer set search_path='' as $$
 select (r.payload->>'kg')::numeric from gym_private.partner_members me
 join gym_private.partner_members peer on peer.pair_id=me.pair_id and peer.user_id<>me.user_id
 join gym_private.weight_visibility v on v.owner_id=peer.user_id and v.visible
 join public.body_records r on r.owner_id=peer.user_id and r.kind='weight' and not r.deleted
 where me.user_id=auth.uid() order by r.payload->>'day' desc,r.payload->>'recorded' desc,r.id desc limit 1
$$;

-- A fresh password session and the existing identity are checked on the server.
-- The login identifier and the email-provider identity change in one transaction.
create or replace function gym_private.check_username_identifier() returns trigger language plpgsql set search_path='' as $$
begin
 if TG_OP='UPDATE' and new.email is not distinct from old.email then return new;end if;
 if new.email is null or new.email !~ '^[a-z0-9_]{3,24}@users\.gymbunny\.invalid$' then raise exception 'Invalid username';end if;
 if TG_OP='UPDATE' and current_setting('gymbunny.rename_user',true) is distinct from old.id::text then raise exception 'Use the username change form';end if;
 return new;
end $$;
create table gym_private.rename_requests(
 owner_id uuid primary key references auth.users on delete cascade,
 original_session uuid not null, challenge uuid not null, requested timestamptz not null
);
alter table gym_private.rename_requests enable row level security;
create function public.begin_username_change() returns uuid language plpgsql security definer set search_path='' as $$
declare token uuid:=gen_random_uuid();
begin
 insert into gym_private.rename_requests values(auth.uid(),(auth.jwt()->>'session_id')::uuid,token,clock_timestamp())
 on conflict(owner_id) do update set original_session=excluded.original_session,challenge=excluded.challenge,requested=excluded.requested;
 return token;
end $$;
create function public.rename_username(new_name text, proof uuid) returns text language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); old_email text; name text:=lower(trim(new_name)); address text;
begin
 if name is null or name !~ '^[a-z0-9_]{3,24}$' then raise exception 'Use 3–24 letters, numbers or underscores';end if;
 if not exists(select from auth.sessions s join auth.mfa_amr_claims c on c.session_id=s.id
 join gym_private.rename_requests q on q.owner_id=s.user_id and q.original_session<>s.id and q.challenge=proof and q.requested<=s.created_at and q.requested>clock_timestamp()-interval '5 minutes'
 where s.user_id=me and s.id=(auth.jwt()->>'session_id')::uuid and c.authentication_method='password'
 and c.created_at>clock_timestamp()-interval '90 seconds' and s.created_at>clock_timestamp()-interval '90 seconds') then raise exception 'Sign in with your current password again';end if;
 select email into strict old_email from auth.users where id=me for update;
 if old_email is distinct from auth.jwt()->>'email' then raise exception 'Username changed. Sign in again';end if;
 address:=name||'@users.gymbunny.invalid';
 if address=old_email then return name;end if;
 perform set_config('gymbunny.rename_user',me::text,true);
 update auth.users set email=address,raw_user_meta_data=coalesce(raw_user_meta_data,'{}')||jsonb_build_object('email',address),updated_at=now() where id=me;
 update auth.identities set identity_data=identity_data||jsonb_build_object('email',address),updated_at=now()
 where user_id=me and provider='email' and identity_data->>'email'=old_email;
 if not found then raise exception 'Could not update login identity';end if;
 delete from gym_private.rename_requests where owner_id=me and challenge=proof;
 return name;
exception when unique_violation then raise exception 'Username already taken';
end $$;
revoke all on function public.apply_body_operation(uuid,text,uuid,bigint,jsonb,boolean),public.weight_visibility(boolean),public.partner_current_weight(),public.begin_username_change(),public.rename_username(text,uuid) from public,anon,authenticated;
grant execute on function public.apply_body_operation(uuid,text,uuid,bigint,jsonb,boolean),public.weight_visibility(boolean),public.partner_current_weight(),public.begin_username_change(),public.rename_username(text,uuid) to authenticated;
commit;
