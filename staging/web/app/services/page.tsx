import Link from "next/link";
import { Section } from "@/components/section";

const services = [
  {
    type: "website", title: "Websites",
    description: "A clear, responsive home for your business, designed to turn interest into inquiries.",
    detail: "Marketing sites, landing pages, and redesigns.",
  },
  {
    type: "web-app", title: "Web applications",
    description: "Purpose-built tools that make complex tasks easier for your customers and team.",
    detail: "Portals, dashboards, and connected workflows.",
  },
  {
    type: "mobile-app", title: "Mobile experiences",
    description: "Focused mobile experiences with clear navigation and thoughtful user journeys.",
    detail: "App planning, interfaces, and core product flows.",
  },
  {
    type: "brand-and-site", title: "Brand + website",
    description: "A consistent visual identity and website that make your business feel like one coherent brand.",
    detail: "Visual direction, typography, and website design.",
  },
  {
    type: "maintenance", title: "Maintenance & improvements",
    description: "Keep your existing website useful as your content, customers, and priorities change.",
    detail: "Content updates, fixes, and usability improvements.",
  },
  {
    type: "consulting", title: "UX & consulting",
    description: "Get a clearer view of what to improve, what to build, and where to start.",
    detail: "UX reviews, project scoping, and practical recommendations.",
  },
];

export default function ServicesPage() {
  return (
    <>
      <section className="nf-service-intro">
        <div className="nf-shell py-14 md:py-20">
          <p className="nf-eyebrow">Services</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight text-slate-50 md:text-5xl">
            Websites, apps, and
            <span className="nf-gradient-text"> digital services.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-slate-300 md:text-lg">
            Launch a new project, improve an existing product, or explore our development capabilities.
          </p>
          <Link href="/portfolio" className="nf-button-secondary mt-6">Browse all project types</Link>
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {services.map(service => (
              <article key={service.type} className="nf-service-card">
                <h2 className="text-xl font-semibold text-slate-50">{service.title}</h2>
                <p className="mt-3 text-base leading-7 text-slate-300">{service.description}</p>
                <p className="mt-4 text-sm leading-6 text-slate-400">{service.detail}</p>
              <Link className="nf-button-secondary mt-4" href={"/quote?service=" + service.type}>Request a quote</Link>

              </article>
            ))}
          </div>
        </div>
      </section>
      <Section
        eyebrow="Packages"
        title="Flexible packages with transparent starting points"
        kicker="Pricing ranges help you budget without locking us into a fixed scope too early."
      >
        <div className="grid gap-6 md:grid-cols-3">
          <article className="flex h-full flex-col rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-sm">
            <h3 className="text-sm font-semibold text-slate-50">
              Launch Starter
            </h3>
            <p className="mt-1 text-sky-300">From $2,500</p>
            <p className="mt-2 text-xs text-slate-400">
              Early-stage founders validating an idea.
            </p>
            <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-300">
              <li>• 1-page marketing site or basic product landing</li>
              <li>• Light brand styling (colors, type, components)</li>
              <li>• Mobile-responsive layout</li>
              <li>• Basic SEO setup (titles, meta, alt text)</li>
            </ul>
            <p className="mt-4 text-xs text-slate-500">
              Final pricing depends on scope, complexity, and timelines.
            </p>
          </article>

          <article className="flex h-full flex-col rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-sm">
            <h3 className="text-sm font-semibold text-slate-50">
              Product Ready
            </h3>
            <p className="mt-1 text-sky-300">From $6,500</p>
            <p className="mt-2 text-xs text-slate-400">
              Teams preparing for a major launch or redesign.
            </p>
            <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-300">
              <li>• Multi-page marketing site or core product flows</li>
              <li>• UX mapping and wireframes for key journeys</li>
              <li>• High-fidelity UI for desktop &amp; mobile</li>
              <li>
                • Design system starter kit (buttons, forms, cards, etc.)
              </li>
            </ul>
            <p className="mt-4 text-xs text-slate-500">
              Final pricing depends on scope, complexity, and timelines.
            </p>
          </article>

          <article className="flex h-full flex-col rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-sm">
            <h3 className="text-sm font-semibold text-slate-50">
              Ongoing Partner
            </h3>
            <p className="mt-1 text-sky-300">From $2,000 / month</p>
            <p className="mt-2 text-xs text-slate-400">
              Teams that need ongoing design help.
            </p>
            <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-300">
              <li>• Dedicated design hours each month</li>
              <li>• Project communication by email</li>
              <li>• Design reviews &amp; iterations on live product</li>
              <li>• Priority scheduling for urgent updates</li>
            </ul>
            <p className="mt-4 text-xs text-slate-500">
              Final pricing depends on scope, complexity, and timelines.
            </p>
          </article>
        </div>
      </Section>



    </>
  );
}
