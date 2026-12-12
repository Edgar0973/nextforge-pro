"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";

type Status = "idle" | "submitting" | "success" | "error";
const services = [
  ["website", "Marketing website"],
  ["web-app", "Web application"],
  ["mobile-app", "Mobile app"],
  ["brand-and-site", "Brand + website"],
  ["maintenance", "Maintenance & improvements"],
  ["consulting", "UX & consulting"],
  ["other", "Other project"],
] as const;

const questions: Record<string, { label: string; hint: string }[]> = {
  website: [
    { label: "Current website", hint: "Website address, if you have one." },
    { label: "Pages and key actions", hint: "For example: services, bookings, enquiries, or a product catalogue." },
  ],
  "web-app": [
    { label: "Users and workflows", hint: "Who will use the app, and what should they be able to do?" },
    { label: "Integrations", hint: "Existing tools, accounts, payments, or data it needs to connect with." },
  ],
  "mobile-app": [
    { label: "Target platforms", hint: "iOS, Android, or both?" },
    { label: "Core experience", hint: "Main tasks, device features, and whether an app already exists." },
  ],
  "brand-and-site": [
    { label: "Existing brand assets", hint: "Do you have a logo, colours, or brand guidelines?" },
    { label: "Audience and direction", hint: "Who are you reaching, and how should your business feel?" },
  ],
  maintenance: [
    { label: "Website and platform", hint: "Website address and platform, if known. Do not include passwords." },
    { label: "Support needed", hint: "Describe updates or issues, and whether this is one-off or ongoing." },
  ],
  consulting: [
    { label: "Decision or challenge", hint: "What would you like help evaluating or improving?" },
    { label: "Preferred outcome", hint: "For example: a UX review, clearer scope, or project priorities." },
  ],
};

export default function QuoteForm({ initialService = "", initialProject = "" }: { initialService?: string; initialProject?: string }) {
  const [projectType, setProjectType] = useState(
    services.some(([value]) => value === initialService) ? initialService : ""
  );
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const sending = useRef(false);
  const prompts = questions[projectType] || [];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (key: string) => String(data.get(key) || "").trim();
    const name = value("name");
    const email = value("email");
    const summary = value("details");
    setError(null);

    if (!name || !email || !summary) {
      setStatus("error");
      setError("Enter your contact name, email, and project details.");
      return;
    }

    const answers = prompts.flatMap((prompt, index) => {
      const answer = value("serviceAnswer" + index);
      return answer ? [prompt.label + ": " + answer] : [];
    });
    const details = [summary, ...(initialProject ? ["Selected project: " + initialProject] : []), ...answers].join("\n\n");

    if (details.length > 10000) {
      setStatus("error");
      setError("Please shorten your project details and service answers to 10,000 characters in total.");
      return;
    }

    const body = JSON.stringify({
      name,
      email,
      company: value("company") || undefined,
      projectType: projectType || undefined,
      budget: value("budget") || undefined,
      timeline: value("timeline") || undefined,
      details,
      sourcePage: "/quote",
    });

    if (new TextEncoder().encode(body).length > 24 * 1024) {
      setStatus("error");
      setError("Your request is too large. Please shorten the details or service answers and try again.");
      return;
    }

    sending.current = true;
    setStatus("submitting");
    try {
      const response = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        setStatus("error");
        setError(json?.error || "Something went wrong. Please try again.");
        return;
      }
      form.reset();
      setProjectType("");
      setStatus("success");
    } catch {
      setStatus("error");
      setError("Network error. Your details are still here; please try again.");
    } finally {
      sending.current = false;
    }
  }

  return (
    <form onSubmit={handleSubmit}
      onChange={() => {
        if (status === "success" || status === "error") {
          setStatus("idle");
          setError(null);
        }
      }}
      className="nf-quote-form mt-8"
      aria-busy={status === "submitting"}>
      <p className="mb-7 text-sm leading-6 text-slate-300">
        Enter your name, email, and a short description of your project.
      </p>

      {initialProject && <p className="mb-4 text-sm">Selected project: <strong>{initialProject}</strong></p>}
      <fieldset disabled={status === "submitting"} className="min-w-0 space-y-6">
        <legend className="sr-only">Project quote request</legend>
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label htmlFor="name">Contact name <span>(required)</span></label>
            <input id="name" name="name" autoComplete="name" maxLength={120} required />
          </div>
          <div>
            <label htmlFor="email">Email <span>(required)</span></label>
            <input id="email" name="email" type="email" autoComplete="email"
              maxLength={254} required />
          </div>
        </div>
        <div>
          <label htmlFor="details">Tell us about your project <span>(required)</span></label>
          <textarea id="details" name="details" required defaultValue={initialProject ? `I am interested in ${initialProject.toLowerCase()}. ` : ""} rows={4} maxLength={10000}
            aria-describedby="details-help" />
          <p id="details-help" className="mt-2 text-sm leading-6 text-slate-300">
            Example: I need a five-page website for my bakery so customers can see the menu and request catering.
          </p>
        </div>
        <details open={!!initialService || undefined} className="rounded-lg border border-slate-700">
          <summary className="cursor-pointer rounded-lg p-3 text-sm font-semibold text-sky-200 focus-visible:outline-2 focus-visible:outline-sky-300">
            Add more details <span className="font-normal">(optional)</span>
          </summary>
          <div className="space-y-5 px-3 pb-4 pt-2">
        <div>
          <label htmlFor="company">Company or brand <span>(optional)</span></label>
          <input id="company" name="company" autoComplete="organization" maxLength={180} />
        </div>
        <div>
          <label htmlFor="projectType">What can we help with? <span>(optional)</span></label>
          <select id="projectType" name="projectType" value={projectType}
            onChange={event => setProjectType(event.target.value)}>
            <option value="">Not sure yet</option>
            {services.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>

        {prompts.length > 0 && (
          <fieldset key={projectType} className="nf-service-questions min-w-0 space-y-5">
            <legend className="px-2 text-sm font-semibold text-cyan-200">
              A little more about this service — optional
            </legend>
            {prompts.map((prompt, index) => (
              <div key={prompt.label}>
                <label htmlFor={"serviceAnswer" + index}>{prompt.label}</label>
                <p id={"serviceHint" + index} className="mb-2 text-sm leading-6 text-slate-400">
                  {prompt.hint}
                </p>
                <textarea id={"serviceAnswer" + index} name={"serviceAnswer" + index}
                  aria-describedby={"serviceHint" + index} rows={2} maxLength={2000} />
              </div>
            ))}
          </fieldset>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label htmlFor="budget">Budget range <span>(optional)</span></label>
            <select id="budget" name="budget" defaultValue="">
              <option value="">Select a range</option>
              <option value="<2k">Under $2k</option>
              <option value="2k-5k">$2k – $5k</option>
              <option value="5k-10k">$5k – $10k</option>
              <option value="10k+">$10k+</option>
            </select>
          </div>
          <div>
            <label htmlFor="timeline">Timeline <span>(optional)</span></label>
            <select id="timeline" name="timeline" defaultValue="">
              <option value="">Select a timeline</option>
              <option value="asap">ASAP</option>
              <option value="1-3-months">1–3 months</option>
              <option value="3-6-months">3–6 months</option>
              <option value="flexible">Flexible</option>
            </select>
          </div>
        </div>
          </div>
        </details>
        <div className="space-y-3">
          <p id="quote-next-step" className="text-sm leading-6 text-slate-300">
            We’ll review your request and follow up by email. If you accept the quote, you can pay online. Work starts after payment is confirmed.
          </p>
          <button type="submit" className="nf-button" aria-describedby="quote-next-step">
            {status === "submitting" ? "Sending…" : "Request a quote"}
          </button>
        </div>
      </fieldset>

      <div role="status" aria-live="polite" aria-atomic="true">
        {status === "success" && (
          <p className="mt-5 text-base text-emerald-300">
            <strong>Request received.</strong> We’ll review your project and follow up by email.
          </p>
        )}
      </div>
      {status === "error" && error && (
        <p role="alert" className="mt-5 text-base text-rose-300">{error}</p>
      )}
    </form>
  );
}
