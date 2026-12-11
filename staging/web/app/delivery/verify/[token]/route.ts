import { privatePageStyles } from "@/lib/privatePageStyles";
import type { NextRequest } from "next/server";
import { liveDeliveryEnabled, liveDeliveryOrigin } from "@/lib/liveDelivery";
import { quoteHeaders, quoteToken, tokenHash } from "@/lib/privateQuote";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

type Context = { params: Promise<{ token: string }> };
const reply = (status: number, body: string) => new Response(body, {
  status, headers: { ...quoteHeaders, "Content-Type": "text/plain; charset=utf-8" },
});

export async function GET(req: NextRequest, context: Context) {
  const { token } = await context.params;
  if (!liveDeliveryEnabled(req.nextUrl.origin) || !quoteToken.test(token)) return reply(404, "Link unavailable.");
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Confirm your delivery email</title><style>${privatePageStyles}</style><main><header><p>NextForge Pro</p><h1>Confirm your delivery email</h1></header><p>Confirm this address so NextForge Pro can email your project download.</p><form method="post" action="/delivery/verify/${token}"><button>Confirm email address</button></form></main></html>`, {
    headers: { ...quoteHeaders, "Referrer-Policy": "strict-origin", "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" },
  });
}

export async function POST(req: NextRequest, context: Context) {
  const { token } = await context.params;
  if (!liveDeliveryEnabled(req.nextUrl.origin) || !quoteToken.test(token)) return reply(404, "Link unavailable.");
  if (req.headers.get("origin") !== liveDeliveryOrigin || req.headers.get("sec-fetch-site") === "cross-site") return reply(403, "Invalid origin.");
  if (!supabaseAdmin) return reply(503, "Email verification is temporarily unavailable.");
  const { data, error } = await supabaseAdmin.rpc("nextforge_verify_delivery_email", { p_hash: tokenHash(token) });
  if (error) return reply(503, "Email verification is temporarily unavailable.");
  return data === true ? reply(200, "Your email address is confirmed for delivery.") : reply(404, "Link unavailable.");
}
