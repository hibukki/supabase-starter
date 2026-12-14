DROP POLICY "Allow everyone to read posts" ON "public"."posts";

ALTER TABLE "public"."posts"
  ADD COLUMN "published" boolean NOT NULL DEFAULT false;

CREATE POLICY "Allow everyone to read published posts" ON "public"."posts"
  FOR SELECT
  TO "anon", "authenticated"
  USING (published);

CREATE POLICY "Allow users to read their own drafts" ON "public"."posts"
  FOR SELECT
  TO "authenticated"
  USING ((( SELECT auth.uid() AS uid) = author_id));
