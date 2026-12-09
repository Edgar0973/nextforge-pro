import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

export const quoteToken = /^[A-Za-z0-9_-]{43}$/;
export const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
export const offerTable = "nextforge_quote_offers";
export const quoteHeaders = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
};

export async function findOffer(db: SupabaseClient, token: string) {
  if (!quoteToken.test(token)) return null;
  const { data, error } = await db.from(offerTable)
    .select("lead_id,price_cents,scope,terms,expires_at,accepted_at,rejected_at,requote_requested_at")
    .eq("token_hash", tokenHash(token)).maybeSingle();
  if (error) throw new Error("Quote lookup unavailable");
  return data;
}

export async function findReplacedRejectedOffer(db: SupabaseClient, token: string, cutoff: string) {
  if (!quoteToken.test(token)) return null;
  const { data, error } = await db.from("nextforge_quote_history")
    .select("lead_id,price_cents,scope,terms,expires_at,accepted_at,rejected_at,requote_requested_at")
    .eq("token_hash", tokenHash(token)).gt("rejected_at", cutoff).maybeSingle();
  if (error) throw new Error("Quote history unavailable");
  return data;
}
