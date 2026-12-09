import { notFound } from "next/navigation";
import { sessionEnabled } from "@/lib/stagingAdminSession";

export const dynamic = "force-dynamic";

export default async function AdminSignIn({ searchParams }: { searchParams: Promise<{ failed?: string }> }) {
  if (!sessionEnabled) notFound();
  const { failed } = await searchParams;
  const field = "mt-1 block w-full rounded-lg border border-slate-500 bg-slate-950 px-3 py-2 text-slate-100";
  return (
    <main className="mx-auto w-full max-w-md px-4 py-12">
      <form action="/api/admin/session" method="post" className="space-y-4 rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100">
        <h1 className="text-2xl font-semibold">Staging admin sign-in</h1>
        {failed && <p role="alert" className="text-rose-300">The username or password was incorrect.</p>}
        <label className="block font-medium">Username
          <input name="username" autoComplete="username" required maxLength={120} className={field} />
        </label>
        <label className="block font-medium">Password
          <input name="password" type="password" autoComplete="current-password" required maxLength={256} className={field} />
        </label>
        <label className="flex items-start gap-2">
          <input name="remember" value="yes" type="checkbox" className="mt-1" />
          <span>Keep me signed in on this device</span>
        </label>
        <button type="submit" className="nf-button w-full justify-center">Sign in</button>
      </form>
    </main>
  );
}
