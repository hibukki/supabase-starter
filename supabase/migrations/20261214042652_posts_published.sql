DROP POLICY "Posts are readable by everyone" ON "public"."posts";

ALTER TABLE "public"."posts"
  ADD COLUMN "published" boolean NOT NULL DEFAULT false;

CREATE POLICY "Published posts and own drafts are readable" ON "public"."posts"
  FOR SELECT
  TO "anon", "authenticated"
  USING ((published OR (( SELECT auth.uid() AS uid) = author_id)));
