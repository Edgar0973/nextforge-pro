"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";

type Kind = "contact" | "support" | "billing";
type Status = "idle" | "submitting" | "success" | "error";

const copy = {
  contact: {
    action: "Send message",
    success: "Your message has been received. We will reply by email.",
    message: "Message",
    hint: "Tell us what you would like to discuss.",
  },
  support: {
    action: "Send support request",
    success: "Your support request has been received. We will reply by email.",
    message: "Issue details",
    hint: "Include the affected page, what you expected, and what happened instead.",
  },
  billing: {
    action: "Send billing enquiry",
    success: "Your billing request has been received. We will reply by email.",
    message: "Billing question",
    hint: "Describe the invoice or payment question. Do not include card details.",
  },
} as const;

export default function InquiryForm({ kind }: { kind: Kind }) {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [messageLength, setMessageLength] = useState(0);
  const sending = useRef(false);
  const result = useRef<HTMLDivElement>(null);
  const config = copy[kind];
  const needsName = kind !== "contact";
  const id = (field: string) => kind + "-" + field;

  useEffect(() => {
    if (status === "success" || status === "error") {
      result.current?.focus();
    }
  }, [status]);

  function clearFeedback() {
    if (status === "success" || status === "error") {
      setStatus("idle");
      setError("");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;

    const form = event.currentTarget;
    const fields = new FormData(form);
    const text = (field: string) => String(fields.get(field) || "").trim();

    const payload: Record<string, string> = {
      name: text("name"),
      email: text("email"),
      company: text("company"),
      message: text("message"),
      sourcePage: "/" + kind,
    };
    if (kind === "support") payload.subject = text("subject");
    if (kind === "billing") payload.invoiceNumber = text("invoiceNumber");

    const required = ["email", "message"];
    if (needsName) required.push("name");
    if (kind === "support") required.push("subject");

    const missing = required.find(field => !payload[field]);
    if (missing) {
      setError("Please complete the required fields. Blank spaces do not count as an answer.");
      setStatus("error");
      return;
    }

    const limits: Record<string, number> = {
      name: 120, email: 254, company: 180,
      subject: 180, invoiceNumber: 120, message: 10000, sourcePage: 180,
    };
    if (Object.entries(payload).some(([field, value]) => value.length > limits[field])) {
      setError("One of your answers is too long. Please shorten it and try again.");
      setStatus("error");
      return;
    }

    const body = JSON.stringify(payload);
    if (new TextEncoder().encode(body).length > 24 * 1024) {
      setError("Your message is too large to send. Please shorten it and try again.");
      setStatus("error");
      return;
    }

    sending.current = true;
    setError("");
    setStatus("submitting");

    try {
      const response = await fetch("/api/" + kind, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        setError(response.status >= 500
          ? "We could not receive your request right now. Your details are still here; please try again later."
          : "We could not accept the request. Check your details and try again.");
        setStatus("error");
        return;
      }

      if (data?.success !== true) {
        setError("The server did not confirm receipt. Your details have been kept.");
        setStatus("error");
        return;
      }

      form.reset();
      setMessageLength(0);
      setStatus("success");
    } catch {
      setError("Receipt could not be confirmed because the connection was interrupted. Your details have been kept.");
      setStatus("error");
    } finally {
      sending.current = false;
    }
  }

  return (
    <form onSubmit={submit} onChange={clearFeedback}
      className="nf-quote-form mt-8" aria-busy={status === "submitting"}>
      <fieldset disabled={status === "submitting"} className="min-w-0 space-y-6">
        <legend className="sr-only">{config.action}</legend>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor={id("name")}>
              Name <span>({needsName ? "required" : "optional"})</span>
            </label>
            <input id={id("name")} name="name" autoComplete="name"
              required={needsName} maxLength={120} />
          </div>
          <div>
            <label htmlFor={id("email")}>Email <span>(required)</span></label>
            <input id={id("email")} name="email" type="email"
              autoComplete="email" required maxLength={254} />
          </div>
        </div>

        <div>
          <label htmlFor={id("company")}>Company <span>(optional)</span></label>
          <input id={id("company")} name="company"
            autoComplete="organization" maxLength={180} />
        </div>

        {kind === "support" && (
          <div>
            <label htmlFor={id("subject")}>Subject <span>(required)</span></label>
            <input id={id("subject")} name="subject" required maxLength={180}
              placeholder="A short description of the issue" />
          </div>
        )}

        {kind === "billing" && (
          <div>
            <label htmlFor={id("invoiceNumber")}>
              Invoice number <span>(optional)</span>
            </label>
            <input id={id("invoiceNumber")} name="invoiceNumber"
              maxLength={120} placeholder="For example: NFP-2026-001" />
          </div>
        )}

        <div>
          <label htmlFor={id("message")}>
            {config.message} <span>(required)</span>
          </label>
          <p id={id("hint")} className="mb-3 text-sm leading-6 text-slate-400">
            {config.hint}
          </p>
          <textarea id={id("message")} name="message" rows={6}
            required maxLength={10000}
            aria-describedby={id("hint") + " " + id("count")}
            onChange={event => setMessageLength(event.target.value.length)} />
          <p id={id("count")} className="mt-2 text-right text-xs text-slate-400">
            {messageLength.toLocaleString("en-US")} / 10,000 characters
          </p>
        </div>

        <button type="submit" className="nf-button"
          disabled={status === "submitting"}>
          {status === "submitting" ? "Sending..." : config.action}
        </button>
      </fieldset>

      <div ref={result} tabIndex={-1}
        role="status" aria-live="polite" aria-atomic="true"
        className={status === "success" || status === "error" ? "nf-form-result mt-6" : ""}>
        {status === "success" && <p className="text-emerald-300">{config.success}</p>}
        {status === "error" && <p className="text-rose-300">{error}</p>}
      </div>
    </form>
  );
}
