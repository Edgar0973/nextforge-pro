import Link from "next/link";
import { notFound } from "next/navigation";
import { allProjects, projectCatalog } from "@/lib/project-catalog";
import DemoExperience from "@/components/demo-experience";
import CategoryDemo from "@/components/category-demo";

const kinds = ["commerce", "subscriptions", "dating", "marketplace"];
export function generateStaticParams() {
  return projectCatalog.flatMap(group => group.projects.map(project => ({ id: project.id })));
}
export default async function DemoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = allProjects.find(item => item.id === id);
  if (!project) notFound();
  const kind = kinds[projectCatalog.findIndex(group => group.category === project.category)];
  return <main className="nf-shell studio-section">
    <Link href="/portfolio" className="studio-link">Back to project catalog</Link>
    <p className="nf-eyebrow mt-6">Interactive concept prototype</p>
    <h1 className="studio-title">{project.title}</h1>
    <p className="studio-intro">Explore a shared demonstration of this project category. This prototype uses fictional data, local interactions and simulated transactions. It is not a live commercial service or a finished customer application.</p>
    {kind ? <DemoExperience key={id} kind={kind} /> : <CategoryDemo key={id} category={project.category} />}
    <Link className="nf-button mt-8" href={"/quote?service=other&project="+encodeURIComponent(id)}>Request a similar project</Link>
  </main>;
}
