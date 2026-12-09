import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const sessionName = "__Host-nf-staging-admin";
export const sessionEnabled = process.env.NEXTFORGE_STAGING_SESSION_LOGIN === "1";
export const sessionSeconds = 12 * 60 * 60;
export const rememberSeconds = 400 * 24 * 60 * 60;
export const sessionCookie = { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/" };

function signature(payload: string, user: string, secret: string) {
  return createHmac("sha256", secret)
    .update("nextforge-staging-admin-v1\0")
    .update(user)
    .update("\0")
    .update(payload)
    .digest("base64url");
}

export function sameText(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createSession(user: string, secret: string, remember: boolean, now = Date.now()) {
  const expiry = Math.floor(now / 1000) + (remember ? rememberSeconds : sessionSeconds);
  const payload = expiry + "." + randomBytes(16).toString("base64url") + (remember ? ".r" : "");
  return payload + "." + signature(payload, user, secret);
}

export function validSession(token: string | undefined, user: string, secret: string, now = Date.now()) {
  if (!token || !/^\d{10}\.[A-Za-z0-9_-]{22}(?:\.r)?\.[A-Za-z0-9_-]{43}$/.test(token)) return false;
  const [expiry] = token.split(".");
  const separator = token.lastIndexOf(".");
  const seconds = Number(expiry) - Math.floor(now / 1000);
  return seconds > 0 && seconds <= rememberSeconds &&
    sameText(token.slice(separator + 1), signature(token.slice(0, separator), user, secret));
}

// Renew on a real visit at most once per day, after signature verification.
export function shouldRenewSession(token: string, now = Date.now()) {
  const [expiry, , mode] = token.split(".");
  return mode === "r" && Number(expiry) - Math.floor(now / 1000) <= rememberSeconds - 86400;
}
