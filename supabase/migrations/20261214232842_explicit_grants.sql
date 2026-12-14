REVOKE ALL ON SEQUENCE "public"."posts_id_seq" FROM "anon";

REVOKE ALL ON SEQUENCE "public"."posts_id_seq" FROM "authenticated";

REVOKE ALL ON SEQUENCE "public"."posts_id_seq" FROM "service_role";

REVOKE ALL ON TABLE "public"."posts" FROM "anon";

GRANT SELECT ON TABLE "public"."posts" TO "anon";

REVOKE ALL ON TABLE "public"."posts" FROM "authenticated";

REVOKE ALL ("author_id") ON TABLE "public"."posts" FROM "authenticated";

GRANT INSERT ("author_id") ON TABLE "public"."posts" TO "authenticated";

REVOKE ALL ("body") ON TABLE "public"."posts" FROM "authenticated";

GRANT INSERT ("body"), UPDATE ("body") ON TABLE "public"."posts" TO "authenticated";

REVOKE ALL ("published") ON TABLE "public"."posts" FROM "authenticated";

GRANT INSERT ("published"), UPDATE ("published") ON TABLE "public"."posts" TO "authenticated";

REVOKE ALL ("title") ON TABLE "public"."posts" FROM "authenticated";

GRANT INSERT ("title"), UPDATE ("title") ON TABLE "public"."posts" TO "authenticated";

GRANT DELETE, SELECT ON TABLE "public"."posts" TO "authenticated";

REVOKE ALL ON TABLE "public"."posts" FROM "service_role";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."posts" TO "service_role";

REVOKE ALL ON TABLE "public"."profiles" FROM "anon";

GRANT SELECT ON TABLE "public"."profiles" TO "anon";

REVOKE ALL ON TABLE "public"."profiles" FROM "authenticated";

REVOKE ALL ("display_name") ON TABLE "public"."profiles" FROM "authenticated";

GRANT UPDATE ("display_name") ON TABLE "public"."profiles" TO "authenticated";

GRANT SELECT ON TABLE "public"."profiles" TO "authenticated";

REVOKE ALL ON TABLE "public"."profiles" FROM "service_role";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "public"."profiles" TO "service_role";
