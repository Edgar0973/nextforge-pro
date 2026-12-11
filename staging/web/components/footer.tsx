import Link from "next/link";
import { Brand } from "./brand";

export function Footer() {
  return (
    <footer className="nf-footer">
      <div className="nf-shell py-8">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <Brand linked={false} />
          <a href="mailto:contact@nextforgepro.com"
            className="inline-flex min-h-11 items-center break-all text-base text-cyan-200">
            contact@nextforgepro.com
          </a>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-5 text-sm text-slate-400">
          <p>© {new Date().getFullYear()} NextForge Pro. All rights reserved.</p>
          <nav aria-label="Support and policies" className="flex flex-wrap gap-x-5 gap-y-1">
            <Link href="/support">Project support</Link>
            <Link href="/billing">Billing</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
