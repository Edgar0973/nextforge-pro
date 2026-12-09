import { NextRequest, NextResponse } from "next/server";
import { createSession, rememberSeconds, sameText, sessionCookie, sessionEnabled, sessionName } from "@/lib/stagingAdminSession";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };

function redirect(location: string) {
  return new NextResponse(null, { status: 303, headers: { ...headers, Location: location } });
}

export async function POST(req: NextRequest) {
  if (!sessionEnabled) return new NextResponse(null, { status: 404, headers });
  if (req.headers.get("origin") !== req.nextUrl.origin || req.headers.get("sec-fetch-site") === "cross-site") {
    return new NextResponse(null, { status: 403, headers });
  }
  if (!/^application\/x-www-form-urlencoded(?:\s*;|\s*$)/i.test(req.headers.get("content-type") ?? "")) {
    return new NextResponse(null, { status: 415, headers });
  }
  const raw = await req.text();
  if (Buffer.byteLength(raw, "utf8") > 4096) return new NextResponse(null, { status: 413, headers });
  const fields = new URLSearchParams(raw);
  if (fields.get("action") === "sign-out") {
    const response = redirect("/admin/sign-in");
    response.cookies.set(sessionName, "", { ...sessionCookie, maxAge: 0 });
    return response;
  }
  const user = process.env.ADMIN_BASIC_USER;
  const secret = process.env.ADMIN_BASIC_PASS;
  if (!user || !secret) return new NextResponse(null, { status: 503, headers });
  if (fields.getAll("username").length !== 1 || fields.getAll("password").length !== 1 ||
      !sameText(fields.get("username") ?? "", user) || !sameText(fields.get("password") ?? "", secret)) {
    return redirect("/admin/sign-in?failed=1");
  }
  const remember = fields.get("remember") === "yes";
  const response = redirect("/admin/leads");
  response.cookies.set(sessionName, createSession(user, secret, remember), { ...sessionCookie, ...(remember && { maxAge: rememberSeconds }) });
  return response;
}
