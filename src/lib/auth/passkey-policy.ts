/**
 * Passkey (WebAuthn) second login factor — currently DISABLED in every
 * environment (prod, dev, local): phone + OTP alone signs in.
 *
 * To turn it back on for a deployment, set `WATCHTOWER_REQUIRE_PASSKEY=true`
 * in that Vercel project's env and redeploy. Enrollment / operator passkey
 * management still work; they just aren't checked at login while this is off.
 */
export function isPasskeyRequired(): boolean {
  return process.env.WATCHTOWER_REQUIRE_PASSKEY?.trim().toLowerCase() === 'true';
}
