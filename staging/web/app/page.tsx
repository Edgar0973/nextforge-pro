import styles from "./home-refresh.module.css";


const reasons = [
  { title: "Right-sized solutions", body: "Start with the features your business actually needs, then expand when it makes sense." },
  { title: "Clear project scope", body: "Understand the proposed deliverables and pricing before development begins." },
  { title: "Built for real people", body: "Readable content, intuitive navigation, and responsive experiences across devices." },
];

const steps = [
  { number: "01", title: "Share your idea", description: "Tell us about your business, goals, and the features you have in mind." },
  { number: "02", title: "Review a proposal", description: "Get a recommended scope and a quote based on your project requirements." },
  { number: "03", title: "Build with purpose", description: "Refine the experience, review progress, and prepare for a thoughtful launch." },
];

export default function HomePage() {
  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="home-title">
        <div className={styles.shell}>
          <div className={styles.heroGrid}>
            <div className={styles.heroCopy}>
              <p className={styles.eyebrow}><span className={styles.eyebrowDot} /> WEBSITES · WEB APPS · MOBILE APPS</p>
              <h1 id="home-title">Professional websites and apps. <span>Without the premium agency price.</span></h1>
              <p className={styles.heroDescription}>Modern websites, web apps, and mobile experiences for startups and growing businesses. We focus on the features you actually need, with a clear proposal tailored to your goals and budget.</p>

              <p className={styles.heroFinePrint}>Clear proposals <span aria-hidden="true">·</span> Practical scope <span aria-hidden="true">·</span> Budget-conscious solutions</p>
            </div>
            <div className={styles.heroVisual} aria-hidden="true">
              <div className={styles.previewWindow}>
                <div className={styles.previewTop}><span className={styles.previewDots}><i/><i/><i/></span><span>NextForge / Interface concept</span><span className={styles.previewStatus}>DESIGN PREVIEW</span></div>
                <div className={styles.previewBody}>
                  <div className={styles.previewSidebar}><div className={styles.previewBrand}>N<span>F</span></div><span className={styles.sidebarOn}/><span/><span/><span/></div>
                  <div className={styles.previewMain}>
                    <div className={styles.previewSmall}>A better digital experience</div>
                    <div className={styles.previewHeadline}>Make your next move count.</div>
                    <div className={styles.previewSubline}/>
                    <div className={styles.previewSublineShort}/>
                    <div className={styles.previewColumns}><div className={styles.previewChart}><div/><div/><div/><div/><div/><div/><div/></div><div className={styles.previewInfo}><div/><span/><span/><span/></div></div>
                  </div>
                </div>
              </div>
              <div className={styles.visualCaption}><span className={styles.captionSpark}>✦</span> Designed to feel premium. Built to make sense.</div>
            </div>
          </div>
          <div className={styles.credibilityStrip}><span>For growing businesses</span><span>For founders and startups</span><span>For ideas ready to take shape</span></div>
        </div>
      </section>



      <section className={`${styles.section} ${styles.altSection}`} aria-labelledby="value-heading"><div className={styles.shell}>
        <div className={styles.sectionHead}><div><p className={styles.kicker}>THE NEXTFORGE APPROACH</p><h2 id="value-heading">High standards. <span>Sensible budgets.</span></h2></div><p>A professional online presence should be achievable without paying for features your business does not need.</p></div>
        <div className={styles.valueGrid}>{reasons.map((item, index) => <article className={styles.valueCard} key={item.title}><span className={styles.valueIndex}>0{index + 1}</span><h3>{item.title}</h3><p>{item.body}</p></article>)}</div>
      </div></section>

      <section className={styles.section} aria-labelledby="work-heading"><div className={styles.shell}>
        <div className={styles.sectionHead}><div><p className={styles.kicker}>DESIGN DIRECTION</p><h2 id="work-heading">Built to look the part. <span>Made to work.</span></h2></div><p>From clean customer-facing pages to useful business dashboards, every project starts with the people who will use it.</p></div>
        <div className={styles.showcaseGrid}><article className={`${styles.showcase} ${styles.showcaseOne}`}><span className={styles.demoTag}>ILLUSTRATIVE CONCEPT</span><div className={styles.showcaseWebsite}><div className={styles.showcaseToolbar}><span/><span/><span/></div><div className={styles.showcaseTitle}/><div className={styles.showcaseLine}/><div className={styles.showcaseButton}/><div className={styles.showcaseTiles}><i/><i/><i/></div></div><h3>Business web presence</h3><p>A clear, responsive experience designed around your customers.</p></article><article className={`${styles.showcase} ${styles.showcaseTwo}`}><span className={styles.demoTag}>ILLUSTRATIVE CONCEPT</span><div className={styles.showcaseMobile}><div className={styles.phoneFrame}><span className={styles.phoneNotch}/><div className={styles.phoneGreeting}/><div className={styles.phoneCard}/><div className={styles.phoneRows}><i/><i/><i/></div></div><div className={styles.floatCard}><div/><span/><span/></div></div><h3>Custom application experience</h3><p>Turn complex tasks into simpler, more intuitive workflows.</p></article></div>
        <div className={styles.portfolioLink}><p>Concept visuals are examples, not claims about past client results.</p></div>
      </div></section>

      <section className={`${styles.section} ${styles.altSection}`} aria-labelledby="process-heading"><div className={styles.shell}>
        <div className={styles.sectionHead}><div><p className={styles.kicker}>A STRAIGHTFORWARD PROCESS</p><h2 id="process-heading">From first conversation <span>to launch.</span></h2></div><p>A simple process, clear communication, and a defined scope before development begins.</p></div>
        <div className={styles.stepsGrid}>{steps.map((step) => <article className={styles.stepCard} key={step.number}><span>{step.number}</span><h3>{step.title}</h3><p>{step.description}</p></article>)}</div>
      </div></section>

      <section className={styles.section} aria-labelledby="faq-heading"><div className={styles.shell}>
        <div className={styles.sectionHead}><div><p className={styles.kicker}>GOOD QUESTIONS</p><h2 id="faq-heading">Know what to expect <span>before you start.</span></h2></div></div>
        <div className={styles.faqGrid}><details><summary>How much does a website cost?</summary><p>Cost depends on the pages, features, and integrations you need. Tell us your priorities and budget, and we&apos;ll recommend a practical scope with clear pricing before any work begins.</p></details><details><summary>Can I start small and add features later?</summary><p>Yes. We can discuss a phased approach and prioritize the features that matter most for your first release.</p></details><details><summary>Do you build mobile apps and custom tools?</summary><p>Yes. Tell us what you need the application to do and we&apos;ll assess the scope before providing a proposal.</p></details><details><summary>How do I get started?</summary><p>Use the project quote form to describe your idea. We can then discuss requirements, scope, and next steps.</p></details></div>
      </div></section>


    </div>
  );
}
