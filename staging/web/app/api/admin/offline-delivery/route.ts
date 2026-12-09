import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { sessionEnabled } from "@/lib/stagingAdminSession";
import { createHmac } from "node:crypto";
import { quoteClearance, testPaymentsEnabled } from "@/lib/quoteClearance";

const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest) {
  if (!sessionEnabled) return new NextResponse(null, { status: 404, headers });
  if (request.headers.get("origin") !== request.nextUrl.origin ||
      request.headers.get("sec-fetch-site") === "cross-site") {
    return new NextResponse("Open the staging dashboard and try again.", { status: 403, headers });
  }
  if (!/^application\/x-www-form-urlencoded(?:\s*;|\s*$)/i.test(request.headers.get("content-type") ?? "")) {
    return new NextResponse(null, { status: 415, headers });
  }
  const body = await request.text();
  if (Buffer.byteLength(body, "utf8") > 512) return new NextResponse(null, { status: 413, headers });
  const form = new URLSearchParams(body);
  const leadId = form.get("leadId") ?? "";
  const digest = form.get("evidenceSha256") ?? "";
  if (form.get("confirm") !== "approve-offline-delivery" ||
      !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(leadId) || !/^[a-f0-9]{64}$/.test(digest)) {
    return new NextResponse("Invalid delivery decision.", { status: 400, headers });
  }
  const secret = process.env.ADMIN_BASIC_PASS;
  if (!supabaseAdmin || !secret) return new NextResponse("Delivery approvals are unavailable.", { status: 503, headers });
  if (testPaymentsEnabled) {
    const clearance = await quoteClearance(supabaseAdmin, leadId);
    if (clearance !== "cleared") return new NextResponse("Verified payment is required for delivery.", {
      status: clearance === "unavailable" ? 503 : 409, headers
    });
  }
  const orderId = "nf_" + leadId.replaceAll("-", "");
  const stamp = new Date().toISOString();
  const proof = createHmac("sha256", secret)
    .update(["nextforge-offline-delivery-v1", orderId, digest, stamp].join("\n")).digest("hex");
  const { data, error } = await supabaseAdmin.rpc("nextforge_request_offline_delivery", {
    p_order_id: orderId, p_evidence_sha256: digest, p_request_stamp: stamp, p_request_proof: proof,
  });
  if (error) return new NextResponse("Could not save the delivery decision.", { status: 503, headers });
  if (data !== true) return new NextResponse("This review is no longer available for approval. Refresh the dashboard.", { status: 409, headers });
  return new NextResponse(null, { status: 303, headers: { ...headers, Location: "/admin/leads?lead=" + leadId } });
}
