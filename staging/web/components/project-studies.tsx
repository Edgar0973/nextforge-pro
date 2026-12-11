const studies = [
  ["Storefront", "Help shoppers compare products and reach checkout with confidence."],
  ["Appointment booking", "Guide customers from choosing a service to selecting an available time."],
  ["Client workspace", "Give clients one place to follow project progress and collect their files."],
];

export function ProjectStudies() {
  return <div className="studio-studies">
    {studies.map(([title, description], index) => (
      <article key={title}>
        <div className="studio-study-art" aria-hidden="true" style={{ backgroundPosition: `${index * 50}% center` }} />
        <div className="studio-study-copy"><h3>{title}</h3><p>{description}</p></div>
      </article>
    ))}
  </div>;
}
