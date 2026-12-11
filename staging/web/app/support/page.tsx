import SupportForm from "./supportForm";

export const metadata = {
  title: "Support | NextForge Pro",
  description: "Describe the issue and the website or application affected so we can understand what needs attention.",
};

export default function Page() {
  return (
    <div className="nf-shell py-14 md:py-20">
      <div className="studio-form-layout">
        <header>
          <p className="nf-eyebrow">Support</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-50 md:text-5xl">
            Help with your existing project.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-slate-300">
            Describe the issue and the website or application affected so we can understand what needs attention.
          </p>
        </header>
        <SupportForm />
      </div>
    </div>
  );
}
