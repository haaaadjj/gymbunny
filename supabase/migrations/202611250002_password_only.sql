begin;
-- Guard GoTrue's credential fields as well as the browser flow. Signup with
-- automatic confirmation uses an encrypted password and leaves these tokens empty.
create function gym_private.password_only() returns trigger language plpgsql set search_path='' as $$
begin
 if TG_OP='INSERT' and coalesce(new.encrypted_password,'')='' then raise exception 'Password required';end if;
 if coalesce(new.email_change,'')<>'' or coalesce(new.confirmation_token,'')<>'' or coalesce(new.recovery_token,'')<>'' then raise exception 'Email credential flows are disabled';end if;
 return new;
end $$;
create trigger gymbunny_password_only before insert or update of confirmation_token,recovery_token,email_change on auth.users for each row execute function gym_private.password_only();
commit;
