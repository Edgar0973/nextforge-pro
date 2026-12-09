
export const metadata = {
  title: "About NextForge Pro",
  description:
    "Learn how NextForge Pro approaches websites and digital products with practical scope, thoughtful design, and clear communication.",
};

export default function AboutPage() {
  return (
    <div className="nf-shell py-14 md:py-20">
      <header className="max-w-3xl">
        <p className="nf-eyebrow">About NextForge Pro</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-50 md:text-5xl">
          Practical digital solutions.
          <br />
          <span className="nf-gradient-text">
            A clear, collaborative process.
          </span>
        </h1>
        <p className="mt-6 text-lg leading-8 text-slate-300">
          NextForge Pro helps businesses turn ideas into useful websites
          and digital products, with a focus on the people using them
          and the goals behind them.
        </p>
      </header>

      <section
        aria-labelledby="about-approach"
        className="mt-12 grid gap-10 border-t border-slate-800 pt-10 md:grid-cols-2 md:gap-16"
      >
        <div>
          <h2
            id="about-approach"
            className="text-2xl font-semibold tracking-tight text-slate-50"
          >
            Start with what matters.
          </h2>
          <p className="mt-4 text-base leading-8 text-slate-300">
            A project starts with understanding your business, your audience,
            and what needs to improve. Those priorities shape the scope,
            design, and development decisions.
          </p>
          <p className="mt-4 text-base leading-8 text-slate-300">
            The aim is a useful result with room to grow. Features should
            earn their place by helping your customers or making your
            business easier to run.
          </p>
        </div>

        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-50">
            What working together looks like.
          </h2>
          <dl className="mt-5 space-y-6">
            <div>
              <dt className="font-semibold text-cyan-200">
                Clear expectations
              </dt>
              <dd className="mt-2 text-base leading-7 text-slate-300">
                Agree on deliverables, priorities, and pricing before
                work begins.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-cyan-200">
                Thoughtful decisions
              </dt>
              <dd className="mt-2 text-base leading-7 text-slate-300">
                Consider readable content, intuitive navigation, and
                use across different devices throughout the project.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-cyan-200">
                Open communication
              </dt>
              <dd className="mt-2 text-base leading-7 text-slate-300">
                Review progress, discuss feedback, and make the next
                steps clear.
              </dd>
            </div>
          </dl>
        </div>
      </section>


    </div>
  );
}
