begin;
create schema if not exists gym_private;
revoke all on schema gym_private from public, anon, authenticated;
create table public.catalog_ids(id uuid primary key);
alter table public.catalog_ids enable row level security;
create policy catalog_read on public.catalog_ids for select using(true);
revoke all on public.catalog_ids from public,anon,authenticated;
grant select on public.catalog_ids to anon,authenticated;

create table public.training_records(
 owner_id uuid not null references auth.users(id) on delete cascade,
 kind text not null check(kind in ('profile','custom','favorite','routine','schedule','session')),
 id uuid not null, payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=2097152),
 revision bigint not null check(revision>0), deleted boolean not null default false,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 completion_date date,
 primary key(owner_id,kind,id)
);
create index session_day_idx on public.training_records(owner_id,completion_date) where kind='session' and not deleted;
alter table public.training_records enable row level security;
create policy own_records on public.training_records for select to authenticated using (owner_id=(select auth.uid()));
revoke all on public.training_records from public,anon,authenticated;
grant select on public.training_records to authenticated;

create table gym_private.receipts(owner_id uuid not null references auth.users(id) on delete cascade,operation uuid not null,kind text not null,id uuid not null,revision bigint not null,primary key(owner_id,operation));
create table gym_private.refs(owner_id uuid not null,kind text not null,id uuid not null,slot text not null,catalog uuid references public.catalog_ids(id),related_kind text,related_id uuid,
 primary key(owner_id,kind,id,slot),foreign key(owner_id,kind,id) references public.training_records on delete cascade,
 foreign key(owner_id,related_kind,related_id) references public.training_records,
 check((catalog is not null and related_kind is null and related_id is null) or (catalog is null and related_kind is not null and related_id is not null)));
alter table gym_private.receipts enable row level security;
alter table gym_private.refs enable row level security;
commit;
