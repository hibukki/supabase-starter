DROP POLICY "Allow everyone to read posts" ON "public"."posts";

ALTER TABLE "public"."posts"
  ADD COLUMN "published" boolean NOT NULL DEFAULT false;

CREATE POLICY "Allow reading published posts, and authors their own drafts" ON "public"."posts"
  FOR SELECT
  TO "anon", "authenticated"
  USING ((published OR (( SELECT auth.uid() AS uid) = author_id)));

REVOKE ALL ("published") ON TABLE "public"."posts" FROM "authenticated";

GRANT INSERT ("published"), UPDATE ("published") ON TABLE "public"."posts" TO "authenticated";
