begin;
create function gym_private.check_username_identifier() returns trigger language plpgsql set search_path='' as $$
begin
 if TG_OP='UPDATE' and new.email is not distinct from old.email then return new;end if;
 if new.email is null or new.email !~ '^[a-z0-9_]{3,24}@users\.gymbunny\.invalid$' then raise exception 'Invalid GymBunny username identifier';end if;
 if TG_OP='UPDATE' then raise exception 'The username identifier is immutable';end if;
 return new;
end $$;
create trigger gymbunny_username before insert or update of email on auth.users for each row execute function gym_private.check_username_identifier();
commit;
