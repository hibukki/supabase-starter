// per https://supabase.com/docs/guides/functions/auth#authenticated-user-calls
import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";

export default {
  fetch: withSupabase({ auth: "user" }, async (_req, ctx) => {
    if (!ctx.userClaims) {
      throw new Error(`auth: "user" matched without userClaims (authMode: ${ctx.authMode})`);
    }
    // per https://supabase.com/docs/guides/auth/managing-user-data#removing-account-access
    const { error } = await ctx.supabaseAdmin.auth.admin.deleteUser(ctx.userClaims.id);
    if (error) {
      return Response.json(
        { message: error.message, code: error.code },
        { status: error.status ?? 500 },
      );
    }
    return new Response(null, { status: 204 });
  }),
};
