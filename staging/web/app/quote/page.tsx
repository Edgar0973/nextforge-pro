import QuoteForm from "./QuoteForm";
import { allProjects } from "@/lib/project-catalog";

export const metadata = {
  title: "Request a project quote – NextForge Pro",
  description: "Tell NextForge Pro about your project to receive a tailored quote.",
};

export default async function QuotePage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string | string[]; project?: string | string[] }>;
}) {
  const params = await searchParams;
  const service = typeof params.service === "string" ? params.service : "";
  const project = allProjects.find(item => item.id === params.project);
  return (
    <div className="nf-shell nf-quote-page py-8 md:py-16">
      <div className="studio-form-layout">
        <header><h1 className="text-4xl font-semibold tracking-tight text-slate-50 md:text-5xl">
          Request a quote
        </h1>
        <p className="mt-5 text-base leading-8 text-slate-300 md:text-lg">
          Tell us what you’d like to build so we can recommend an approach and estimate the cost.
        </p>
        </header>
        <QuoteForm key={`${service}:${project?.id ?? ""}`} initialService={service} initialProject={project?.title ?? ""} />
      </div>
    </div>
  );
}
