"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Brand } from "./brand";

const links = [
  { href: "/services", label: "Services" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  useEffect(() => {
    if (!open) return;
    function onEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    }
    function onResize() {
      if (window.innerWidth >= 768) setOpen(false);
    }
    window.addEventListener("keydown", onEscape);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onEscape);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  return (
    <header className="nf-header">
      <div className="nf-shell nf-header-row">
        <Brand priority />
        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          {links.map(link => (
            <Link key={link.href} href={link.href} className="nf-nav-link"
              aria-current={isActive(link.href) ? "page" : undefined}>
              {link.label}
            </Link>
          ))}
          <Link href="/quote" className="nf-button ml-3"
            aria-current={isActive("/quote") ? "page" : undefined}>
            Get a quote <span aria-hidden="true">↗</span>
          </Link>
        </nav>
        <button ref={toggle} type="button"
          className="nf-button-secondary md:hidden"
          onClick={() => setOpen(value => !value)}
          aria-expanded={open} aria-controls="mobile-site-navigation"
          aria-label={open ? "Close navigation" : "Open navigation"}>
          {open ? "Close" : "Menu"}
        </button>
      </div>
      {open && (
        <nav id="mobile-site-navigation" aria-label="Mobile navigation"
          className="nf-mobile-nav md:hidden">
          <div className="nf-shell flex flex-col gap-2 py-4">
            {links.map(link => (
              <Link key={link.href} href={link.href}
                onClick={() => setOpen(false)} className="nf-nav-link"
                aria-current={isActive(link.href) ? "page" : undefined}>
                {link.label}
              </Link>
            ))}
            <Link href="/quote" onClick={() => setOpen(false)} className="nf-button">
              Get a quote <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
