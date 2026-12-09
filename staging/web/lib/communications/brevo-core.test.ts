import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  BREVO_TRANSACTIONAL_EMAIL_URL,
  brevoCredentials,
  createBrevoMemorySink,
  sendTransactionalEmail,
  sendTransactionalSms,
  setBrevoEmailSinkForTests,
} from "./brevo-core.ts";

const key = "test-brevo-key-must-not-be-logged";
const message = {
  to: ["person@example.com"],
  subject: "Quote received",
  text: "Thanks for the request.",
  replyTo: "person@example.com",
};

afterEach(() => {
  setBrevoEmailSinkForTests(undefined);
  delete process.env.BREVO_API_KEY;
  delete process.env.BREVO_SENDER_EMAIL;
  delete process.env.BREVO_SENDER_NAME;
  delete process.env.NEXT_PUBLIC_BREVO_API_KEY;
});

describe("NextForge Brevo email", () => {
  it("records local mail in development and does not call fetch", async () => {
    let called = false;
    const result = await sendTransactionalEmail(message, { NODE_ENV: "development", BREVO_API_KEY: key }, async () => {
      called = true;
      return new Response("{}", { status: 200 });
    });
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.transport, "local-sink");
    assert.equal(called, false);
  });

  it("fails closed in production when Brevo is not configured", async () => {
    let called = false;
    const result = await sendTransactionalEmail(message, { NODE_ENV: "production" }, async () => {
      called = true;
      return new Response("{}", { status: 200 });
    });
    assert.deepEqual(result, { ok: false, reason: "not-configured" });
    assert.equal(called, false);
    assert.equal(brevoCredentials({ BREVO_API_KEY: key, NEXT_PUBLIC_BREVO_API_KEY: "public" }), null);
  });

  it("posts transactional email with the server key and keeps the key out of the result", async () => {
    const seen: Array<{ url: string; init: RequestInit | undefined }> = [];
    const result = await sendTransactionalEmail(
      message,
      { NODE_ENV: "production", BREVO_API_KEY: key, BREVO_SENDER_EMAIL: "notifications@nextforgepro.com", BREVO_SENDER_NAME: "NextForge Pro" },
      async (url, init) => {
        seen.push({ url: String(url), init });
        return new Response(JSON.stringify({ messageId: "brevo-1", apiKey: key }), { status: 201 });
      },
    );
    assert.deepEqual(result, { ok: true, transport: "brevo", messageId: "brevo-1" });
    assert.equal(seen.length, 1);
    assert.equal(seen[0]?.url, BREVO_TRANSACTIONAL_EMAIL_URL);
    const headers = new Headers(seen[0]?.init?.headers);
    assert.equal(headers.get("api-key"), key);
    assert.equal(headers.get("authorization"), null);
    const body = JSON.parse(String(seen[0]?.init?.body)) as { sender: { email: string }; type?: string };
    assert.equal(body.sender.email, "notifications@nextforgepro.com");
    assert.equal(body.type, undefined);
    assert.equal(JSON.stringify(result).includes(key), false);
  });

  it("uses the test sink and refuses SMS before any network call", async () => {
    const sink = createBrevoMemorySink();
    setBrevoEmailSinkForTests(sink);
    const sent = await sendTransactionalEmail(message, { NODE_ENV: "test", BREVO_API_KEY: key }, async () => {
      throw new Error("live-fetch");
    });
    assert.equal(sent.ok, true);
    assert.equal(sink.messages().length, 1);
    const sms = sendTransactionalSms();
    assert.deepEqual(sms, { ok: false, reason: "sms-not-authorized" });
  });
});
