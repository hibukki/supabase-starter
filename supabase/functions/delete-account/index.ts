import "@supabase/functions-js/edge-runtime.d.ts";
// per https://supabase.com/docs/guides/functions/auth#authenticated-user-calls
import { withSupabase, type SupabaseContext } from "@supabase/server";

export default {
  fetch: withSupabase({ auth: "user" }, async (_req, ctx) => {
    if (!ctx.userClaims) {
      throw new Error(`auth: "user" matched without userClaims (authMode: ${ctx.authMode})`);
    }
    // per https://supabase.com/docs/guides/auth/managing-user-data#deleting-users
    await removeOwnAvatars(ctx.supabase, ctx.userClaims.id);
    // per https://supabase.com/docs/guides/auth/managing-user-data#removing-account-access
    const { error } = await ctx.supabaseAdmin.auth.admin.deleteUser(ctx.userClaims.id);
    if (error) throw error;
    return new Response(null, { status: 204 });
  }),
};

// per https://supabase.com/docs/guides/storage/management/delete-objects (at most 1000 per remove)
async function removeOwnAvatars(callerSupabase: SupabaseContext["supabase"], userId: string) {
  const avatars = callerSupabase.storage.from("avatars");
  for (;;) {
    const { data: listed, error: listError } = await avatars.list(userId, { limit: 1000 });
    if (listError) throw listError;
    if (listed.length === 0) return;
    const paths = listed.map((object) => `${userId}/${object.name}`);
    const { data: removed, error: removeError } = await avatars.remove(paths);
    if (removeError) throw removeError;
    if (removed.length !== paths.length) {
      throw new Error(`Removed ${removed.length} of ${paths.length} avatars: ${paths.join(", ")}`);
    }
  }
}
