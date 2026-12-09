import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createSession, rememberSeconds, sessionCookie, sessionEnabled, sessionName, shouldRenewSession, validSession } from "@/lib/stagingAdminSession";

// Temporary, server-side protection until a dedicated admin login exists.
export function proxy(request: NextRequest) {
  const expected = process.env.ADMIN_BASIC_PASS;
  const expectedUser = process.env.ADMIN_BASIC_USER;
  if (!expected || !expectedUser) {
    return new NextResponse("Admin area unavailable", { status: 503 });
  }
  if (sessionEnabled) {
    const path = request.nextUrl.pathname;
    if (path === "/admin/sign-in" || path === "/api/admin/session") return NextResponse.next();
    const token = request.cookies.get(sessionName)?.value;
    if (token && validSession(token, expectedUser, expected)) {
      const response = NextResponse.next();
      if (request.method === "GET" && request.headers.get("sec-fetch-dest") === "document" &&
          !path.startsWith("/api/") && shouldRenewSession(token)) {
        response.headers.set("Cache-Control", "private, no-store");
        response.cookies.set(sessionName, createSession(expectedUser, expected, true), { ...sessionCookie, maxAge: rememberSeconds });
      }
      return response;
    }
    const headers = { "Cache-Control": "private, no-store" };
    if (path.startsWith("/api/admin/")) return NextResponse.json({ error: "Admin sign-in required." }, { status: 401, headers });
    const redirect = NextResponse.redirect(new URL("/admin/sign-in", request.url), 303);
    redirect.headers.set("Cache-Control", headers["Cache-Control"]);
    return redirect;
  }

  const authorization = request.headers.get("authorization") ?? "";
  let authorized = false;
  if (authorization.startsWith("Basic ")) {
    try {
      const encoded = authorization.slice(6).trim();
      const decoded = Buffer.from(encoded, "base64").toString("utf8");
      const divider = decoded.indexOf(":");
      if (divider > -1 && decoded.slice(0, divider) === expectedUser) {
        const submitted = Buffer.from(decoded.slice(divider + 1));
        const secret = Buffer.from(expected);
        authorized = submitted.length === secret.length && timingSafeEqual(submitted, secret);
      }
    } catch {
      authorized = false;
    }
  }

  if (!authorized) {
    return new NextResponse("Authentication required", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="NextForge Admin", charset="UTF-8"', "Cache-Control": "no-store" },
    });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };
