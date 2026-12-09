import { randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { quoteHeaders, tokenHash } from "@/lib/privateQuote";
import { leadUuid } from "@/lib/quoteClearance";
import { stagingDeliveryOrigin } from "@/lib/stagingDelivery";
import { sessionEnabled } from "@/lib/stagingAdminSession";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const reply = (status: number, body: string) => new Response(body, {
  status, headers: { ...quoteHeaders, "Content-Type": "text/plain; charset=utf-8" },
});

export async function POST(req: NextRequest) {
  const origin = stagingDeliveryOrigin();
  if (!sessionEnabled || req.nextUrl.origin !== origin) return reply(404, "Unavailable.");
  if (req.headers.get("origin") !== origin || req.headers.get("sec-fetch-site") === "cross-site") return reply(403, "Invalid origin.");
  if (!/^application\/x-www-form-urlencoded(?:\s*;|\s*$)/i.test(req.headers.get("content-type") ?? "")) {
    return reply(415, "Expected an Admin form.");
  }
  const body = await req.text();
  if (Buffer.byteLength(body) > 512) return reply(413, "Form too large.");
  const form = new URLSearchParams(body);
  const lead = form.get("leadId") ?? "";
  const action = form.get("action");
  if (!leadUuid.test(lead) || !["revoke", "replace"].includes(action ?? "")) return reply(400, "Invalid delivery action.");
  if (!supabaseAdmin) return reply(503, "Delivery controls unavailable.");
  const order = "nf_" + lead.replaceAll("-", "").toLowerCase();

  if (action === "revoke") {
    const { data, error } = await supabaseAdmin.rpc("nextforge_revoke_staging_delivery_links", { p_order_id: order });
    if (error) return reply(503, "Could not revoke delivery links.");
    return reply(data ? 200 : 409, data ? "Delivery links revoked." : "No delivery links to revoke.");
  }
  const digest = form.get("sha256") ?? "";
  if (!/^[a-f0-9]{64}$/.test(digest)) return reply(400, "Invalid package hash.");
  const token = randomBytes(32).toString("base64url");
  const { data, error } = await supabaseAdmin.rpc("nextforge_replace_staging_delivery_link", {
    p_order_id: order, p_token_sha256: tokenHash(token), p_package_sha256: digest,
  });
  if (error) return reply(503, "Could not replace the delivery link.");
  if (!data) return reply(409, "An approved delivery, confirmed payment, and registered package are required.");
  return reply(201, `Replacement link (expires in 24 hours)\n${origin}/delivery/${token}\nKeep this link private. No email was sent.\n`);
}
