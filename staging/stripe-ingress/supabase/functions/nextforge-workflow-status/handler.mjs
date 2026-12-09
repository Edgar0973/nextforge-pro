const stages = ["Requirements", "Design", "Implementation", "Verification", "Delivery"];
const statuses = ["ready", "running", "awaiting-review", "approved", "failed", "cancelled"];
const reply = (status, body) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export function createHandler({ authorize, update, now = Date.now }) {
  return async request => {
    if (request.method !== "PATCH") return reply(405, { error: "Method not allowed" });
    if (!await authorize(request.headers.get("authorization"))) {
      return reply(401, { error: "Unauthorized" });
    }
    if (!/^application\/json(?:\s*;|\s*$)/i.test(request.headers.get("content-type") ?? "")) {
      return reply(415, { error: "Expected JSON" });
    }
    let body;
    try {
      const bytes = await request.bytes();
      if (bytes.length > 1024) return reply(413, { error: "Too large" });
      body = JSON.parse(new TextDecoder().decode(bytes));
    } catch {
      return reply(400, { error: "Invalid snapshot" });
    }
    if (!body || Object.keys(body).length !== 4 ||
        typeof body.orderId !== "string" || !/^nf_[a-f0-9]{32}$/.test(body.orderId) ||
        !stages.includes(body.stage) || !statuses.includes(body.status) ||
        typeof body.updatedAt !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(body.updatedAt) ||
        !(Date.parse(body.updatedAt) <= now() + 60_000)) {
      return reply(400, { error: "Invalid snapshot" });
    }
    try {
      return reply(200, { ok: true, updated: await update(body) });
    } catch {
      return reply(503, { error: "Progress update unavailable" });
    }
  };
}
