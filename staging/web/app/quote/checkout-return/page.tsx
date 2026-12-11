export const metadata = {
  title: "Return to your quote | NextForge Pro",
  robots: { index: false, follow: false },
};

export default function CheckoutReturn() {
  return (
    <main className="studio-receipt nf-shell">
      <h1 className="text-2xl font-semibold">Return to your private quote</h1>
      <p>Open the private link you received to check your quote and payment status.</p>
      <p>Work can begin once NextForge confirms payment.</p>
      <a className="studio-link" href="/billing">Ask a billing question →</a>
    </main>
  );
}
