// per https://supabase.com/docs/guides/functions/unit-test#integration-test-setup
import { exportJWK, generateKeyPair, SignJWT } from "@panva/jose";

const signingKeys = await generateKeyPair("RS256");
const signingKeyId = "test-signing-key";

export const supabaseEnv = {
  url: "http://mocksupabase",
  publishableKey: "sb_publishable_test",
  secretKey: "sb_secret_test",
};

export async function setSupabaseEnvVars() {
  const publicJwk = {
    ...(await exportJWK(signingKeys.publicKey)),
    alg: "RS256",
    use: "sig",
    kid: signingKeyId,
  };
  Deno.env.set("SUPABASE_URL", supabaseEnv.url);
  Deno.env.set(
    "SUPABASE_PUBLISHABLE_KEYS",
    JSON.stringify({ default: supabaseEnv.publishableKey }),
  );
  Deno.env.set("SUPABASE_SECRET_KEYS", JSON.stringify({ default: supabaseEnv.secretKey }));
  Deno.env.set("SUPABASE_JWKS", JSON.stringify({ keys: [publicJwk] }));
}

export async function signUserJwt(userId: string) {
  return await new SignJWT({ sub: userId, role: "authenticated" })
    .setProtectedHeader({ alg: "RS256", kid: signingKeyId })
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(signingKeys.privateKey);
}
