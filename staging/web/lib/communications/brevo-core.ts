/**
 * Brevo transactional email for NextForge Pro.
 * Credentials are read when a message is sent. They are not placed in a URL or an error message.
 * Development records the message in memory and does not contact Brevo.
 * SMS is not a customer channel. The SMS helper refuses before any network call.
 */

export const BREVO_TRANSACTIONAL_EMAIL_URL = "https://api.brevo.com/v3/smtp/email";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface TransactionalEmail {
  to: string[];
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}

export type TransactionalEmailResult =
  | { ok: true; transport: "local-sink" | "brevo"; messageId: string }
  | { ok: false; reason: "not-configured" | "invalid-recipient" | "provider-unavailable"; status?: number };

export interface EmailSink {
  messages(): readonly TransactionalEmail[];
  accept(message: TransactionalEmail): void;
}

export function createBrevoMemorySink(): EmailSink {
  const messages: TransactionalEmail[] = [];
  return {
    messages() {
      return messages;
    },
    accept(message) {
      messages.push(message);
    },
  };
}

let testSink: EmailSink | undefined;
const developmentEmails = createBrevoMemorySink();

export function setBrevoEmailSinkForTests(next: EmailSink | undefined): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("A test mail sink cannot replace the application sink.");
  }
  testSink = next;
}

export function developmentBrevoEmails(): readonly TransactionalEmail[] {
  return developmentEmails.messages();
}

export function brevoCredentials(env: NodeJS.ProcessEnv): { apiKey: string; senderEmail: string; senderName: string } | null {
  const apiKey = env.BREVO_API_KEY?.trim() ?? "";
  const senderEmail = env.BREVO_SENDER_EMAIL?.trim().toLowerCase() ?? "";
  const senderName = env.BREVO_SENDER_NAME?.trim() || "NextForge Pro";
  if (apiKey.length < 12 || apiKey.length > 200 || /[\s\u0000-\u001f\u007f]/.test(apiKey)) return null;
  if (env.NEXT_PUBLIC_BREVO_API_KEY?.trim()) return null;
  if (!EMAIL.test(senderEmail) || senderEmail.length > 120) return null;
  if (senderName.length < 1 || senderName.length > 70 || /[\r\n\u0000-\u001f\u007f]/.test(senderName)) return null;
  return { apiKey, senderEmail, senderName };
}

function acceptable(message: TransactionalEmail): boolean {
  if (message.to.length < 1 || message.to.length > 5) return false;
  if (message.to.some((email) => !EMAIL.test(email) || email.length > 120)) return false;
  if (message.subject.length < 1 || message.subject.length > 180 || /[\r\n]/.test(message.subject)) return false;
  if ((message.text.length < 1 && !message.html) || message.text.length > 20_000) return false;
  if (message.replyTo && (!EMAIL.test(message.replyTo) || message.replyTo.length > 120)) return false;
  return true;
}

/**
 * Sends one transactional email, or records it locally outside production.
 * Production without Brevo credentials fails closed and does not pretend the message was sent.
 */
export async function sendTransactionalEmail(
  message: TransactionalEmail,
  env: NodeJS.ProcessEnv = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<TransactionalEmailResult> {
  if (typeof window !== "undefined") {
    throw new Error("Brevo communications are server-only.");
  }
  if (!acceptable(message)) return { ok: false, reason: "invalid-recipient" };
  if (env.NODE_ENV === "test") {
    if (!testSink) return { ok: false, reason: "not-configured" };
    testSink.accept(message);
    return { ok: true, transport: "local-sink", messageId: `local-${testSink.messages().length}` };
  }
  if (env.NODE_ENV !== "production") {
    developmentEmails.accept(message);
    return { ok: true, transport: "local-sink", messageId: `local-${developmentEmails.messages().length}` };
  }
  const credentials = brevoCredentials(env);
  if (!credentials) return { ok: false, reason: "not-configured" };
  let response: Response;
  try {
    response = await fetchImpl(BREVO_TRANSACTIONAL_EMAIL_URL, {
      method: "POST",
      redirect: "error",
      headers: {
        "api-key": credentials.apiKey,
        accept: "application/json",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        sender: { name: credentials.senderName, email: credentials.senderEmail },
        to: message.to.map((email) => ({ email })),
        subject: message.subject,
        textContent: message.text,
        ...(message.html ? { htmlContent: message.html } : {}),
        ...(message.replyTo ? { replyTo: { email: message.replyTo } } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return { ok: false, reason: "provider-unavailable" };
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    return { ok: false, reason: "provider-unavailable", status: response.status };
  }
  const body = (await response.json().catch(() => null)) as { messageId?: unknown } | null;
  const id = typeof body?.messageId === "string" && body.messageId ? body.messageId : "brevo";
  return { ok: true, transport: "brevo", messageId: id.slice(0, 80) };
}

/** NextForge Pro customer communication is email only. This never opens a network request. */
export function sendTransactionalSms(): { ok: false; reason: "sms-not-authorized" } {
  return { ok: false, reason: "sms-not-authorized" };
}
