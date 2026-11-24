begin;
create function gym_private.require(ok boolean,msg text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Invalid training data: %',msg using errcode='22023';end if;end $$;
create function gym_private.positive(v jsonb, whole boolean, maximum numeric) returns boolean language sql immutable as $$
 select case when jsonb_typeof(v)='number' then (v::text)::numeric between 0 and maximum and (not whole or trunc((v::text)::numeric)=(v::text)::numeric) else false end $$;
create function gym_private.day_ok(v text) returns boolean language plpgsql immutable as $$
begin return v ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and to_char(v::date,'YYYY-MM-DD')=v; exception when others then return false; end $$;
create function gym_private.measure(v text) returns boolean language sql immutable as $$ select v in ('weighted','weighted_bodyweight','assisted','bodyweight','timed') $$;
create function gym_private.strings(v jsonb) returns boolean language plpgsql immutable as $$
begin if jsonb_typeof(v) is distinct from 'array' then return false; end if;return not exists(select from jsonb_array_elements(v) a where jsonb_typeof(a)<>'string' or length(trim(a#>>'{}')) not between 1 and 12000);end $$;
create function gym_private.exercise_ref(u uuid,k text,i uuid,slot text,ex uuid) returns void language plpgsql as $$
begin if exists(select from public.catalog_ids where id=ex) then insert into gym_private.refs values(u,k,i,slot,ex,null,null);
else insert into gym_private.refs values(u,k,i,slot,null,'custom',ex); end if;end $$;
create function gym_private.validate_record(u uuid,k text,i uuid,p jsonb) returns void language plpgsql set search_path='' as $$
declare b jsonb;s jsonb;v jsonb;m text;x record;bi uuid;si uuid;known uuid[]:='{}';done_count integer:=0;
begin
perform gym_private.require(jsonb_typeof(p)='object','payload');
if k in ('session','routine','custom') then perform gym_private.require(jsonb_typeof(p->'name')='string' and length(trim(p->>'name')) between 1 and 180,'name');end if;
if k='profile' then
 perform gym_private.require(i=u and (p->>'theme') in ('system','dark','light') and (p->>'unit') in ('kg','lb') and (p->>'accent') ~ '^#[a-fA-F0-9]{6}$' and gym_private.positive(p->'rest',true,3600) and jsonb_typeof(p->'autoRest')='boolean','preferences');
elsif k='custom' then
 perform gym_private.require((p->>'id')::uuid=i and gym_private.measure(p->>'type') and not exists(select from public.catalog_ids where id=i) and gym_private.strings(p->'primary') and gym_private.strings(p->'secondary') and gym_private.strings(p->'aliases') and gym_private.strings(p->'instructions') and length(trim(p->>'equipment')) between 1 and 180 and length(trim(p->>'movement')) between 1 and 180 and p->>'source'='Personal' and p->>'license'='Private' and p->>'media' is null,'custom exercise');
elsif k='favorite' then
 perform gym_private.require(i=(p->>'exerciseId')::uuid,'favorite'); perform gym_private.exercise_ref(u,k,i,'exercise',i);
elsif k='schedule' then
 insert into gym_private.refs values(u,k,i,'routine',null,'routine',(p->>'routineId')::uuid);
 perform gym_private.require(gym_private.day_ok(p->>'start') and p ? 'end' and (p->>'end' is null or (gym_private.day_ok(p->>'end') and p->>'end'>=p->>'start')) and jsonb_typeof(p->'weekdays')='array' and jsonb_array_length(p->'weekdays')<=7 and jsonb_typeof(p->'exceptions')='object','schedule');
 for v in select * from jsonb_array_elements(p->'weekdays') loop perform gym_private.require(gym_private.positive(v,true,6),'weekday'); end loop;
 for x in select * from jsonb_each_text(p->'exceptions') loop perform gym_private.require(gym_private.day_ok(x.key) and (x.value is null or gym_private.day_ok(x.value)),'exception');end loop;
else
 perform gym_private.require(jsonb_typeof(p->'blocks')='array' and jsonb_array_length(p->'blocks')<=200 and jsonb_typeof(p->'notes')='string' and length(p->>'notes')<=8000,'workout');
 for b in select * from jsonb_array_elements(p->'blocks') loop
 bi:=(b->>'id')::uuid; m:=b->>'type';
 perform gym_private.require(bi is not null and not(bi=any(known)) and gym_private.measure(m) and length(trim(b->>'name')) between 1 and 180 and jsonb_typeof(b->'notes')='string' and length(b->>'notes')<=8000 and b ? 'rest' and (b->>'rest' is null or gym_private.positive(b->'rest',true,3600)) and jsonb_typeof(b->'sets')='array' and jsonb_array_length(b->'sets')<=200,'exercise block');
 known:=array_append(known,bi); perform gym_private.exercise_ref(u,k,i,bi::text,(b->>'exerciseId')::uuid);
 for s in select * from jsonb_array_elements(b->'sets') loop
 si:=(s->>'id')::uuid;perform gym_private.require(si is not null and not(si=any(known)) and jsonb_typeof(s->'done')='boolean','set');known:=array_append(known,si);
 foreach v in array array[s->'actual',s->'target'] loop
 perform gym_private.require(jsonb_typeof(v)='object' and v ?& array['kg','reps','seconds'] and (v->>'kg' is null or gym_private.positive(v->'kg',false,1000000)) and (v->>'reps' is null or gym_private.positive(v->'reps',true,1000000)) and (v->>'seconds' is null or gym_private.positive(v->'seconds',true,1000000)),'set measurements');
 end loop;
 if (s->>'done')::boolean then
 perform gym_private.require(k='session' and case when m='timed' then (s#>>'{actual,seconds}')::numeric>0 else (s#>>'{actual,reps}')::numeric>0 and (m='bodyweight' or s#>>'{actual,kg}' is not null) end,'completed set');done_count:=done_count+1;end if;
 end loop;end loop;
 if k='routine' then perform gym_private.require(gym_private.strings(p->'muscles') and gym_private.strings(p->'equipment'),'routine filters');
 else
 perform gym_private.require((p->>'start')::timestamptz is not null and p ?& array['end','day','routineId','scheduleId','occurrence','timer'] and ((p->>'state'='active' and p->>'end' is null and p->>'day' is null) or (p->>'state'='finished' and done_count>0 and gym_private.day_ok(p->>'day') and (p->>'end')::timestamptz >= (p->>'start')::timestamptz)),'session state');
 if p->>'timer' is not null then v:=p->'timer';perform gym_private.require(gym_private.positive(v->'remaining',true,1000000) and gym_private.positive(v->'duration',true,1000000) and v ? 'end' and (v->>'end' is null or gym_private.positive(v->'end',true,99999999999999)),'timer');end if;
 if p->>'routineId' is not null then insert into gym_private.refs values(u,k,i,'routine',null,'routine',(p->>'routineId')::uuid);end if;
 if p->>'scheduleId' is not null then perform gym_private.require(gym_private.day_ok(p->>'occurrence'),'occurrence');insert into gym_private.refs values(u,k,i,'schedule',null,'schedule',(p->>'scheduleId')::uuid);end if;
 end if;
end if;end $$;

-- All writes enter through one owner-derived, revision-checked transaction.
create function public.apply_training_operation(op uuid,entity_kind text,entity_id uuid,expected_revision bigint,body jsonb,is_deleted boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();r public.training_records;receipt gym_private.receipts;next_rev bigint;
begin
 if u is null then raise exception 'Sign in required' using errcode='42501';end if;
 perform gym_private.require(entity_kind in ('profile','favorite','custom','schedule','routine','session') and entity_id is not null and op is not null and expected_revision>=0 and is_deleted is not null,'operation');
 perform pg_advisory_xact_lock(hashtextextended(u::text,0));
 select * into receipt from gym_private.receipts where owner_id=u and operation=op;
 if found then perform gym_private.require(receipt.kind=entity_kind and receipt.id=entity_id,'operation identity');return jsonb_build_object('revision',receipt.revision);end if;
 select * into r from public.training_records where owner_id=u and kind=entity_kind and id=entity_id;
 if coalesce(r.revision,0)<>expected_revision then return jsonb_build_object('conflict',to_jsonb(r));end if;
 next_rev:=expected_revision+1;
 insert into public.training_records(owner_id,kind,id,payload,revision,deleted,completion_date)
 values(u,entity_kind,entity_id,body,next_rev,is_deleted,case when entity_kind='session' then (body->>'day')::date end)
 on conflict(owner_id,kind,id) do update set payload=excluded.payload,revision=excluded.revision,deleted=excluded.deleted,completion_date=excluded.completion_date,updated_at=now();
 delete from gym_private.refs where owner_id=u and kind=entity_kind and id=entity_id;
 perform gym_private.validate_record(u,entity_kind,entity_id,body);
 insert into gym_private.receipts values(u,op,entity_kind,entity_id,next_rev);
 return jsonb_build_object('revision',next_rev);
end $$;
revoke all on function public.apply_training_operation(uuid,text,uuid,bigint,jsonb,boolean) from public,anon;
grant execute on function public.apply_training_operation(uuid,text,uuid,bigint,jsonb,boolean) to authenticated;
revoke all on all functions in schema gym_private from public,anon,authenticated;
commit;
