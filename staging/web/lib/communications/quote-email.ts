import type { TransactionalEmail, TransactionalEmailResult } from "./brevo-core";

type QuoteEmail = {
  recipient: string | null;
  link: string;
  totalCents: number;
  expiresLabel: string;
};
type SendEmail = (message: TransactionalEmail) => Promise<TransactionalEmailResult>;

export function isStagingQuoteEmailTest(leadId: string, recipient: string | null, origin: string, env: NodeJS.ProcessEnv) {
  return env.VERCEL_ENV === "preview" &&
    /^nextforge-pro-staging-[a-z0-9]+-edgardo-sotos-projects\.vercel\.app$/.test(env.VERCEL_URL ?? "") &&
    origin === `https://${env.VERCEL_URL}` &&
    /^[0-9a-f-]{36}$/.test(leadId) && leadId === env.NEXTFORGE_STAGING_QUOTE_EMAIL_LEAD &&
    recipient === "quotes@nextforgepro.com";
}

export async function deliverStagingQuoteEmail(quote: QuoteEmail, send: SendEmail) {
  const message = buildQuoteEmail(quote);
  const result = await send({ ...message, subject: "[Staging test] " + message.subject });
  return result.ok && result.transport === "brevo"
    ? "The email provider accepted the staging quote email."
    : "Staging email delivery was not confirmed. Copy the private link if needed.";
}

export async function deliverQuoteEmail(quote: QuoteEmail, env: NodeJS.ProcessEnv, send: SendEmail) {
  const manual = "Copy this link for the intended customer.";
  if (env.NEXTFORGE_QUOTE_EMAIL_ENABLED !== "1" || env.VERCEL_ENV !== "production" ||
      new URL(quote.link).origin !== "https://www.nextforgepro.com" ||
      env.DISABLE_LEAD_EMAILS === "1" || env.DISABLE_LEAD_RECEIPT_EMAILS === "1") return manual;

  const result = await send(buildQuoteEmail(quote));
  return result.ok && result.transport === "brevo"
    ? "The email provider accepted the quote email."
    : "Email delivery was not confirmed. You can copy this link for the intended customer.";
}

export function buildQuoteEmail(quote: QuoteEmail): TransactionalEmail {
  const total = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(quote.totalCents / 100);
  return {
    to: quote.recipient ? [quote.recipient] : [],
    subject: "Your NextForge Pro website quote",
    text: [
      "Your website quote is ready to review.",
      `Quote total ${total} USD`,
      `Review the scope, price, and terms at ${quote.link}`,
      `This private link expires ${quote.expiresLabel} Eastern time.`,
      "If you have questions, reply to this email.",
    ].join("\n\n"),
    replyTo: "quotes@nextforgepro.com",
  };
}
