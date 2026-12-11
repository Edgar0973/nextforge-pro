import Link from "next/link";
import { ProjectStudies } from "@/components/project-studies";

export default function PortfolioPage() {
  return <main className="nf-shell studio-section">
    <h1 className="studio-title">Design concepts</h1>
    <p className="studio-intro">Three examples of how a website or application can support a small business. Each focuses on a different customer task.</p>
    <ProjectStudies />
    <Link className="nf-button" href="/quote">Discuss a similar project</Link>
  </main>;
}
