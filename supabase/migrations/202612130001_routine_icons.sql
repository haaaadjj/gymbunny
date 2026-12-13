begin;
-- Old clients submit complete payloads without the optional icon.
create function gym_private.preserve_routine_icon() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.payload ? 'icon' and not new.payload ? 'icon' then
    new.payload := new.payload || jsonb_build_object('icon',old.payload->'icon');
  end if;
  if new.payload ? 'icon' and (jsonb_typeof(new.payload->'icon') <> 'string' or
      new.payload->>'icon' not in (
        'layers','dumbbell','biceps','footprints','bike','activity','heart','flame','zap','timer',
        'target','trophy','star','rabbit','mountain','weight','stretch','waves','medal','sun'
      )) then
    new.payload := new.payload - 'icon';
  end if;
  return new;
end $$;
revoke all on function gym_private.preserve_routine_icon() from public, anon, authenticated;
create trigger preserve_routine_icon before insert or update of payload on public.training_records
for each row when (new.kind = 'routine') execute function gym_private.preserve_routine_icon();

-- Keep the existing sanitized partner copy. Only add the two appearance fields.
alter function gym_private.shared_plan(jsonb) rename to shared_plan_content;
create function gym_private.shared_plan(plan jsonb) returns jsonb language sql set search_path='' as $$
  select gym_private.shared_plan_content(plan) ||
    jsonb_strip_nulls(jsonb_build_object('color',plan->'color','icon',plan->'icon'))
$$;
revoke all on function gym_private.shared_plan(jsonb) from public, anon, authenticated;
commit;
