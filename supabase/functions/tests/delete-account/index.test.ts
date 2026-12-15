// fetch-mocking per https://supabase.com/docs/guides/functions/unit-test#integration-tests-testing-the-full-edge-function
import { assertEquals } from "@std/assert";
import { assertSpyCalls, stub } from "@std/testing/mock";
import deleteAccount from "../../delete-account/index.ts";
import { exportSupabaseEnv, signUserJwt, supabaseEnv } from "../utils/supabase_env.ts";

await exportSupabaseEnv();
const callerId = crypto.randomUUID();

async function deleteAccountRequest(headers: Record<string, string>) {
  return await deleteAccount.fetch(
    new Request(`${supabaseEnv.url}/functions/v1/delete-account`, {
      method: "POST",
      headers: { apikey: supabaseEnv.publishableKey, ...headers },
    }),
  );
}

Deno.test("deletes the calling user with the secret key", async () => {
  using fetchStub = stub(globalThis, "fetch", () => Promise.resolve(Response.json({})));

  const response = await deleteAccountRequest({
    Authorization: `Bearer ${await signUserJwt(callerId)}`,
  });

  assertEquals(response.status, 204);
  const deleteRequests = fetchStub.calls
    .map((call) => new Request(...call.args))
    .filter((request) => request.method === "DELETE");
  assertEquals(
    deleteRequests.map((request) => [request.url, request.headers.get("apikey")]),
    [[`${supabaseEnv.url}/auth/v1/admin/users/${callerId}`, supabaseEnv.secretKey]],
  );
});

Deno.test("returns the Auth error", async () => {
  using _fetchStub = stub(globalThis, "fetch", () =>
    Promise.resolve(
      Response.json(
        { code: 404, error_code: "user_not_found", msg: "User not found" },
        { status: 404 },
      ),
    ),
  );

  const response = await deleteAccountRequest({
    Authorization: `Bearer ${await signUserJwt(callerId)}`,
  });

  assertEquals(response.status, 404);
  assertEquals(await response.json(), { message: "User not found", code: "user_not_found" });
});

Deno.test("rejects a request without a user JWT", async () => {
  using fetchStub = stub(globalThis, "fetch");

  const response = await deleteAccountRequest({});

  assertEquals(response.status, 401);
  await response.body?.cancel();
  assertSpyCalls(fetchStub, 0);
});
