export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-slate-800 bg-slate-950">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <a href="/admin/leads" className="font-semibold">NextForge Pro Admin</a>

        </div>
      </header>
      {children}
    </>
  );
}
