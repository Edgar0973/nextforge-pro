import type { Metadata } from "next";
import "./globals.css";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { PublicChrome } from "@/components/public-chrome";

export const metadata: Metadata = {
  title: "NextForge Pro – Websites & Digital Solutions",
  description:
    "Websites, web applications, and digital experiences built around your business.",
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/icon.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        {/* Techy background glow */}
        <div className="pointer-events-none fixed inset-0 -z-10">
          <div className="absolute inset-x-0 -top-40 h-80 bg-gradient-to-b from-cyan-500/30 via-transparent to-transparent blur-3xl" />
          <div className="absolute -left-40 top-1/3 h-80 w-80 rounded-full bg-gradient-to-tr from-fuchsia-500/30 to-cyan-500/20 blur-3xl" />
          <div className="absolute -right-40 bottom-0 h-80 w-80 rounded-full bg-gradient-to-tr from-violet-400/20 to-cyan-400/20 blur-3xl" />
          <div className="absolute inset-0 bg-slate-950/80" />
        </div>

        <div className="flex min-h-screen flex-col">
          <PublicChrome><Header /></PublicChrome>

          {/* Each page renders inside here */}
          <div className="flex-1">{children}</div>

          <PublicChrome><Footer /></PublicChrome>
        </div>
      </body>
    </html>
  );
}