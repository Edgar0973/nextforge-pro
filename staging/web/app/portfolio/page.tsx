"use client";

import Link from "next/link";
import { useState } from "react";
import { projectCatalog, allProjects } from "@/lib/project-catalog";

export default function PortfolioPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const groups = projectCatalog.filter(group => !category || group.category === category).map(group => ({
    ...group,
    projects: group.projects.filter(project => (project.title + " " + group.category).toLowerCase().includes(query.trim().toLowerCase()))
  })).filter(group => group.projects.length > 0);
  const count = groups.reduce((sum, group) => sum + group.projects.length, 0);
  return <main className="nf-shell studio-section">
    <h1 className="studio-title">Explore what we can build</h1>
    <p className="studio-intro">Browse {allProjects.length} project types across {projectCatalog.length} categories. From online stores and dating apps to subscription platforms and custom business software, choose a starting point for your project.</p>
    <div className="nf-quote-form grid gap-4 md:grid-cols-2">
      <div><label htmlFor="catalog-search">Search project types</label><input id="catalog-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="E-commerce, dating, subscriptions…" /></div>
      <div><label htmlFor="catalog-category">Category</label><select id="catalog-category" value={category} onChange={event => setCategory(event.target.value)}><option value="">All categories</option>{projectCatalog.map(group => <option key={group.category}>{group.category}</option>)}</select></div>
    </div>
    <p className="my-6 text-sm" role="status">{count} project types found.</p>
    {groups.map(group => <section key={group.category} id={group.projects[0].id} className="mb-10 scroll-mt-24">
      <h2 className="mb-4 text-2xl font-semibold">{group.category}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {group.projects.map(project => <article key={project.id} className="nf-service-card flex flex-col items-start gap-4">
          <h3 className="text-lg font-semibold">{project.title}</h3>
          {projectCatalog.slice(0,4).some(g => g.category === group.category) && <><p className="text-sm text-slate-300">Shared interactive category prototype</p><Link className="nf-button" href={"/portfolio/demo/" + project.id}>Try interactive demo</Link></>}
          <Link className="nf-button-secondary mt-auto" href={"/quote?service=other&project=" + encodeURIComponent(project.id)}>Request a quote</Link>
        </article>)}
      </div>
    </section>)}
    {!count && <p>No matching projects. Try another search or choose a different category.</p>}
    <section className="mt-10">
      <h2 className="text-2xl font-semibold">Have something else in mind?</h2>
      <p className="my-4">Tell us about your custom project.</p>
      <Link className="nf-button" href="/quote">Request a custom quote</Link>
    </section>
  </main>;
}
