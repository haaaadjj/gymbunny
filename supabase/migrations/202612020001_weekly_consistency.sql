begin;
-- Older clients validate and replace entire JSON payloads. Preserve the fields
-- they cannot represent, inside the existing revision-checked transaction.
create function gym_private.preserve_weekly_fields() returns trigger
language plpgsql set search_path = '' as $$
declare
  field text;
  item jsonb;
  monday date;
  previous date;
begin
  field := case new.kind when 'routine' then 'color' when 'session' then 'routineColor'
            when 'profile' then 'weeklyGoals' end;
  if field is null then return new; end if;
  if tg_op = 'UPDATE' and old.payload ? field and not new.payload ? field then
    new.payload := new.payload || jsonb_build_object(field, old.payload->field);
  end if;
  if not new.payload ? field then return new; end if;
  if field <> 'weeklyGoals' then
    if jsonb_typeof(new.payload->field) <> 'string'
      or (new.payload->>field) !~ '^#[a-fA-F0-9]{6}$' then
      raise exception 'Invalid routine color';
    end if;
    if tg_op = 'UPDATE' and field = 'routineColor' and old.payload ? field
      and old.payload->field <> new.payload->field then
      raise exception 'Workout color snapshot cannot change';
    end if;
  else
    for item in select value from jsonb_array_elements(new.payload->field) loop
      if jsonb_typeof(item) <> 'object' or not (item ?& array['effectiveMonday','days'])
        or jsonb_typeof(item->'days') <> 'number' or (item->>'days') !~ '^[1-7]$'
        or jsonb_typeof(item->'effectiveMonday') <> 'string'
        or (item->>'effectiveMonday') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
        raise exception 'Invalid weekly goal';
      end if;
      monday := (item->>'effectiveMonday')::date;
      if extract(isodow from monday) <> 1 or monday <= previous then
        raise exception 'Weekly goals must have distinct increasing Mondays';
      end if;
      previous := monday;
    end loop;
    if tg_op = 'UPDATE' and old.payload ? field then
      -- Conflict resolution can add missing weeks but cannot erase recorded weeks.
      if exists (select 1 from jsonb_array_elements(old.payload->field) o
                 where not exists (select 1 from jsonb_array_elements(new.payload->field) n
                    where n->>'effectiveMonday' = o->>'effectiveMonday')) then
        raise exception 'Cannot drop weekly goal history';
      end if;
    end if;
  end if;
  return new;
end $$;
revoke all on function gym_private.preserve_weekly_fields() from public, anon, authenticated;
create trigger preserve_weekly_fields before insert or update of payload on public.training_records
for each row execute function gym_private.preserve_weekly_fields();
commit;
