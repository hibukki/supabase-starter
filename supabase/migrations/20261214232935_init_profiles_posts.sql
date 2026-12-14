SET local check_function_bodies = off;

CREATE SCHEMA "private";

CREATE TABLE "public"."posts" (
  "id"         bigint                   GENERATED ALWAYS AS IDENTITY NOT NULL,
  "title"      text                     NOT NULL,
  "body"       text                     NOT NULL DEFAULT ''::text,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "posts_pkey" PRIMARY KEY (id),
  "author_id"  uuid                     NOT NULL DEFAULT auth.uid()
);

ALTER TABLE "public"."posts"
  ENABLE ROW LEVEL SECURITY;

CREATE TABLE "public"."profiles" (
  "id"           uuid                     NOT NULL,
  "display_name" text                     NOT NULL DEFAULT ''::text,
  "created_at"   timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "profiles_pkey" PRIMARY KEY (id)
);

ALTER TABLE "public"."profiles"
  ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON SEQUENCE "public"."posts_id_seq" FROM "anon";

REVOKE ALL ON SEQUENCE "public"."posts_id_seq" FROM "authenticated";

REVOKE ALL ON SEQUENCE "public"."posts_id_seq" FROM "service_role";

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

ALTER TABLE "public"."profiles"
  ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION private.create_profile_for_new_user();

CREATE POLICY "Allow everyone to read posts" ON "public"."posts"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

CREATE POLICY "Allow everyone to read profiles" ON "public"."profiles"
  FOR SELECT
  TO "anon", "authenticated"
  USING (true);

CREATE POLICY "Allow users to update their own profile" ON "public"."profiles"
  FOR UPDATE
  TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) = id))
  WITH CHECK ((( SELECT auth.uid() AS uid) = id));

REVOKE ALL ON FUNCTION "private"."create_profile_for_new_user"() FROM PUBLIC;

REVOKE ALL ON SEQUENCE "public"."posts_id_seq" FROM "postgres";

GRANT SELECT, UPDATE, USAGE ON SEQUENCE "public"."posts_id_seq" TO "postgres";

REVOKE ALL ON TABLE "public"."posts" FROM "anon";

GRANT SELECT ON TABLE "public"."posts" TO "anon";

REVOKE ALL ON TABLE "public"."posts" FROM "authenticated";

REVOKE ALL ("body") ON TABLE "public"."posts" FROM "authenticated";

GRANT INSERT ("body"), UPDATE ("body") ON TABLE "public"."posts" TO "authenticated";

REVOKE ALL ("title") ON TABLE "public"."posts" FROM "authenticated";

GRANT INSERT ("title"), UPDATE ("title") ON TABLE "public"."posts" TO "authenticated";

GRANT DELETE, SELECT ON TABLE "public"."posts" TO "authenticated";

REVOKE ALL ON TABLE "public"."posts" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."posts" TO "postgres";

REVOKE ALL ON TABLE "public"."posts" FROM "service_role";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."posts" TO "service_role";

REVOKE ALL ON TABLE "public"."profiles" FROM "anon";

GRANT SELECT ON TABLE "public"."profiles" TO "anon";

REVOKE ALL ON TABLE "public"."profiles" FROM "authenticated";

REVOKE ALL ("display_name") ON TABLE "public"."profiles" FROM "authenticated";

GRANT UPDATE ("display_name") ON TABLE "public"."profiles" TO "authenticated";

GRANT SELECT ON TABLE "public"."profiles" TO "authenticated";

REVOKE ALL ON TABLE "public"."profiles" FROM "postgres";

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE "public"."profiles" TO "postgres";

REVOKE ALL ON TABLE "public"."profiles" FROM "service_role";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."profiles" TO "service_role";

ALTER TABLE "public"."posts"
  ADD CONSTRAINT "posts_author_id_fkey" FOREIGN KEY (author_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

CREATE INDEX posts_author_id_idx ON public.posts USING btree (author_id);

CREATE POLICY "Allow users to create their own posts" ON "public"."posts"
  FOR INSERT
  TO "authenticated"
  WITH CHECK ((( SELECT auth.uid() AS uid) = author_id));

CREATE POLICY "Allow users to delete their own posts" ON "public"."posts"
  FOR DELETE
  TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) = author_id));

CREATE POLICY "Allow users to update their own posts" ON "public"."posts"
  FOR UPDATE
  TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) = author_id))
  WITH CHECK ((( SELECT auth.uid() AS uid) = author_id));

REVOKE ALL ("author_id") ON TABLE "public"."posts" FROM "authenticated";

GRANT INSERT ("author_id") ON TABLE "public"."posts" TO "authenticated";
