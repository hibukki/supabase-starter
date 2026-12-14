SET local check_function_bodies = off;

DROP TRIGGER "on_auth_user_created" ON "auth"."users";

DROP FUNCTION "public"."create_profile_for_new_user"();

CREATE SCHEMA "private";

CREATE OR REPLACE FUNCTION private.create_profile_for_new_user()
  RETURNS TRIGGER
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path TO ''
  AS $function$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$function$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION private.create_profile_for_new_user();

REVOKE ALL ON FUNCTION "private"."create_profile_for_new_user"() FROM PUBLIC;
