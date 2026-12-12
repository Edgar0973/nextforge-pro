import Link from "next/link";
import { projectCatalog, allProjects } from "@/lib/project-catalog";

export default function HomePage() {
  return (
    <main>
      <section className="studio-hero">
        <div className="nf-shell studio-hero-inner">
          <div>
            <h1>Websites and apps for <em>growing businesses.</em></h1>
            <p>From online stores and subscription apps to marketplaces, social platforms and custom business software, we design and build around your project requirements.</p>
            <div className="studio-actions">
              <Link href="/quote" className="nf-button">Request a quote</Link>
              <Link href="/services" className="nf-button-secondary">Explore services</Link>
            </div>
          </div>
          <div className="studio-art" aria-hidden="true" />
        </div>
      </section>
      <section className="nf-shell studio-section">
        <h2>What could your project look like?</h2>
        <p className="studio-intro">Explore {allProjects.length} project types across {projectCatalog.length} categories.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{projectCatalog.map(group => <Link key={group.category} href={"/portfolio#" + group.projects[0].id} className="nf-service-card block"><h3 className="text-lg font-semibold">{group.category}</h3><p className="mt-2 text-sm">{group.projects.length} project types</p></Link>)}</div>
        <Link href="/portfolio" className="studio-link">Browse all project types →</Link>
      </section>
      <section className="studio-band">
        <div className="nf-shell studio-section">
          <h2>From first conversation to delivery</h2>
          <ol className="studio-steps">
            <li><strong>Describe your project</strong><p>Tell us who you serve, what people need to do, and what you have in place today.</p></li>
            <li><strong>Review your quote</strong><p>Review the scope, price, and terms together before you commit.</p></li>
            <li><strong>Review the build</strong><p>Work through the agreed deliverables and receive your approved project files through a private link.</p></li>
          </ol>
          <Link href="/quote" className="nf-button">Start a project</Link>
        </div>
      </section>
      <section className="nf-shell studio-section studio-faq">
        <h2>Project questions</h2>
        <details><summary>What determines the price?</summary><p>The number of pages, custom workflows, integrations, and available content shape the project scope. Your quote lists the price before work begins.</p></details>
        <details><summary>Can we start with a smaller release?</summary><p>Yes. Include your essential features and any ideas for later in your quote request so we can discuss a phased build.</p></details>
        <details><summary>Where can I get help with an existing project?</summary><p>Use <Link className="studio-link" href="/support">project support</Link> for technical issues or <Link className="studio-link" href="/billing">billing support</Link> for invoice questions.</p></details>
      </section>
    </main>
  );
}
