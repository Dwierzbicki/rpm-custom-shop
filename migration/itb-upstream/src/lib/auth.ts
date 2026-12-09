import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "rpm_itb_session";
const STATE = "rpm_itb_oauth_state";
const MAX_AGE = 60 * 60 * 24 * 7;

export type Session = { sub: string; email: string; name: string; exp: number };

function secret() {
  const value = process.env.ITB_SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("ITB_SESSION_SECRET must be at least 32 characters");
  return value;
}
function signature(data: string) {
  return createHmac("sha256", secret()).update(data).digest("base64url");
}
export function signSession(session: Omit<Session, "exp">) {
  const payload = Buffer.from(JSON.stringify({ ...session, exp: Math.floor(Date.now()/1000)+MAX_AGE })).toString("base64url");
  return payload + "." + signature(payload);
}
export function verifySession(token: string | undefined): Session | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const expected = signature(parts[0]);
  const a = Buffer.from(expected), b = Buffer.from(parts[1]);
  if (a.length !== b.length || !timingSafeEqual(a,b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(parts[0],"base64url").toString()) as Session;
    if (!parsed.sub || !parsed.email || !Number.isFinite(parsed.exp) || parsed.exp <= Date.now()/1000) return null;
    return parsed;
  } catch { return null; }
}
export async function getSession() {
  return verifySession((await cookies()).get(COOKIE)?.value);
}
export const authCookies = { session: COOKIE, state: STATE, maxAge: MAX_AGE };
export function newOAuthState() { return randomBytes(32).toString("base64url"); }
export function authConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.ITB_SESSION_SECRET && process.env.ITB_APP_URL);
}
