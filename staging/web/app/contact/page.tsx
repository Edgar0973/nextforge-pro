import ContactForm from "./ContactForm";

export const metadata = {
  title: "Contact | NextForge Pro",
  description: "For general questions and enquiries, send a message below.",
};

export default function Page() {
  return (
    <div className="nf-shell py-14 md:py-20">
      <div className="studio-form-layout">
        <header>
          <p className="nf-eyebrow">Contact</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-50 md:text-5xl">
            Start a conversation.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-slate-300">
            For general questions and enquiries, send a message below.
          </p>
        </header>
        <ContactForm />
      </div>
    </div>
  );
}
