import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/database.types.ts";

const localStackEnv = JSON.parse(
  execFileSync("supabase", ["status", "--env", "--output-format", "json"], { encoding: "utf8" }),
);

const supabaseAdmin = createClient<Database>(localStackEnv.API_URL, localStackEnv.SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// login-capable user via the Auth admin API, per https://supabase.com/docs/guides/local-development/cli-workflows#step-4-add-seed-data
const { data: createdUser, error } = await supabaseAdmin.auth.admin.createUser({
  email: "test@example.com",
  password: "local-dev-password",
  email_confirm: true,
});
if (error?.code === "email_exists") {
  console.log("test@example.com exists, skipping the seed (pnpm db:reset to re-seed)");
  process.exit();
}
if (error) {
  throw error;
}

const { error: postsError } = await supabaseAdmin.from("posts").insert([
  { author_id: createdUser.user.id, title: "Hello", body: "First seeded post.", published: true },
  {
    author_id: createdUser.user.id,
    title: "Draft",
    body: "Only the author sees this.",
    published: false,
  },
]);
if (postsError) {
  throw postsError;
}
