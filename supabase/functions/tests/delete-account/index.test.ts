// fetch-mocking per https://supabase.com/docs/guides/functions/unit-test#integration-tests-testing-the-full-edge-function
import { assertEquals, assertRejects } from "@std/assert";
import { assertSpyCalls, stub } from "@std/testing/mock";
import { AuthApiError, AuthRetryableFetchError } from "@supabase/supabase-js";
import deleteAccount from "../../delete-account/index.ts";
import { setSupabaseEnvVars, signUserJwt, supabaseEnv } from "../utils/supabase_env.ts";

await setSupabaseEnvVars();
const callerId = crypto.randomUUID();
const callerJwt = await signUserJwt(callerId);
const avatarsListUrl = `${supabaseEnv.url}/storage/v1/object/list/avatars`;
const avatarsRemoveUrl = `${supabaseEnv.url}/storage/v1/object/avatars`;
const authAdminUserUrl = `${supabaseEnv.url}/auth/v1/admin/users/${callerId}`;

async function deleteAccountRequest(headers: Record<string, string>) {
  return await deleteAccount.fetch(
    new Request(`${supabaseEnv.url}/functions/v1/delete-account`, {
      method: "POST",
      headers: { apikey: supabaseEnv.publishableKey, ...headers },
    }),
  );
}

function stubSupabaseApi({
  avatarNames = [],
  removesAvatars = true,
  authAdminDeleteUser = () => Promise.resolve(Response.json({})),
}: {
  avatarNames?: string[];
  removesAvatars?: boolean;
  authAdminDeleteUser?: () => Promise<Response>;
}) {
  let storedAvatarNames = avatarNames;
  return stub(globalThis, "fetch", async (input, init) => {
    const request = new Request(input, init);
    if (request.url === avatarsListUrl) {
      return Response.json(storedAvatarNames.map((name) => ({ name })));
    }
    if (request.url === avatarsRemoveUrl && request.method === "DELETE") {
      if (!removesAvatars) return Response.json([]);
      const { prefixes }: { prefixes: string[] } = await request.json();
      storedAvatarNames = storedAvatarNames.filter(
        (name) => !prefixes.includes(`${callerId}/${name}`),
      );
      return Response.json(prefixes.map((name) => ({ name })));
    }
    if (request.url === authAdminUserUrl && request.method === "GET") {
      return Response.json({ id: callerId });
    }
    if (request.url === authAdminUserUrl && request.method === "DELETE") {
      return await authAdminDeleteUser();
    }
    throw new Error(`unexpected request: ${request.method} ${request.url}`);
  });
}

Deno.test("removes the caller's avatars as the caller, then deletes the caller with the secret key", async () => {
  using fetchStub = stubSupabaseApi({ avatarNames: ["a", "b"] });

  const response = await deleteAccountRequest({ Authorization: `Bearer ${callerJwt}` });

  assertEquals(response.status, 204);
  const asCaller = [supabaseEnv.publishableKey, `Bearer ${callerJwt}`];
  const withSecretKey = [supabaseEnv.secretKey, `Bearer ${supabaseEnv.secretKey}`];
  assertEquals(
    fetchStub.calls
      .map((call) => new Request(...call.args))
      .filter((request) => request.method !== "GET")
      .map((request) => [
        request.method,
        request.url,
        request.headers.get("apikey"),
        request.headers.get("Authorization"),
      ]),
    [
      ["POST", avatarsListUrl, ...asCaller],
      ["DELETE", avatarsRemoveUrl, ...asCaller],
      ["POST", avatarsListUrl, ...asCaller],
      ["DELETE", authAdminUserUrl, ...withSecretKey],
    ],
  );
});

Deno.test("throws when an avatar isn't removed", async () => {
  using _fetchStub = stubSupabaseApi({ avatarNames: ["a"], removesAvatars: false });

  await assertRejects(
    () => deleteAccountRequest({ Authorization: `Bearer ${callerJwt}` }),
    Error,
    "Removed 0 of 1 avatars",
  );
});

Deno.test("throws the Auth error", async () => {
  using _fetchStub = stubSupabaseApi({
    authAdminDeleteUser: () =>
      Promise.resolve(
        Response.json(
          { code: 404, error_code: "user_not_found", msg: "User not found" },
          { status: 404 },
        ),
      ),
  });

  await assertRejects(
    () => deleteAccountRequest({ Authorization: `Bearer ${callerJwt}` }),
    AuthApiError,
    "User not found",
  );
});

Deno.test("throws on an Auth network failure", async () => {
  using _fetchStub = stubSupabaseApi({
    authAdminDeleteUser: () => Promise.reject(new TypeError("boom")),
  });

  await assertRejects(
    () => deleteAccountRequest({ Authorization: `Bearer ${callerJwt}` }),
    AuthRetryableFetchError,
  );
});

Deno.test("rejects a request without a user JWT", async () => {
  using fetchStub = stub(globalThis, "fetch");

  const response = await deleteAccountRequest({});

  assertEquals(response.status, 401);
  await response.body?.cancel();
  assertSpyCalls(fetchStub, 0);
});
