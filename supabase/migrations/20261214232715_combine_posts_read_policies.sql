DROP POLICY "Allow everyone to read published posts" ON "public"."posts";

DROP POLICY "Allow users to read their own drafts" ON "public"."posts";

CREATE POLICY "Allow reading published posts, and authors their own drafts" ON "public"."posts"
  FOR SELECT
  TO "anon", "authenticated"
  USING ((published OR (( SELECT auth.uid() AS uid) = author_id)));
