import BillingForm from "./BillingForm";

export const metadata = {
  title: "Billing | NextForge Pro",
  description: "Send your billing question and include an invoice number if you have one.",
};

export default function Page() {
  return (
    <div className="nf-shell py-14 md:py-20">
      <div className="studio-form-layout">
        <header>
          <p className="nf-eyebrow">Billing</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-50 md:text-5xl">
            Clarity on invoices and payments.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-8 text-slate-300">
            Send your billing question and include an invoice number if you have one.
          </p>
        </header>
        <BillingForm />
      </div>
    </div>
  );
}
