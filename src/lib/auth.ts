/* Single-password sign-in. Works in both the Edge middleware and Node routes (Web Crypto). */

export const COOKIE = "gu_session";

function secret(): string | null {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return null;
  return process.env.SESSION_SECRET || `gu:${pw}`;
}

export function authEnabled(): boolean {
  return !!process.env.APP_PASSWORD;
}

async function hmac(key: string, msg: string): Promise<string> {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(msg));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function makeToken(): Promise<string> {
  const s = secret();
  if (!s) return "";
  const issued = Date.now().toString(36);
  return `${issued}.${await hmac(s, issued)}`;
}

export async function checkToken(token: string | undefined): Promise<boolean> {
  const s = secret();
  if (!s) return true;
  if (!token) return false;
  const [issued, sig] = token.split(".");
  if (!issued || !sig) return false;
  const expected = await hmac(s, issued);
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  const age = Date.now() - parseInt(issued, 36);
  return diff === 0 && age < 1000 * 60 * 60 * 24 * 180;
}

export async function checkPassword(pw: string): Promise<boolean> {
  const real = process.env.APP_PASSWORD || "";
  if (!real) return true;
  // compare digests so timing doesn't leak length or content
  const a = await hmac("pw", pw);
  const b = await hmac("pw", real);
  return a === b;
}
