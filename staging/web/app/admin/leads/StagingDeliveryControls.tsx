import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { stagingDeliveryOrigin } from "@/lib/stagingDelivery";
import { sessionEnabled } from "@/lib/stagingAdminSession";

const outcomes: Record<string, string> = {
  claimed: "Send started. Check Brevo before resending.",
  accepted: "Brevo accepted the delivery email.",
  unconfirmed: "Email delivery was unconfirmed. Check Brevo before resending.",
};

export default async function StagingDeliveryControls({ leadId, orderId, paid }: {
  leadId: string; orderId: string; paid: boolean;
}) {
  if (!sessionEnabled || !stagingDeliveryOrigin() || !supabaseAdmin) return null;
  const { data: link, error } = await supabaseAdmin.from("nextforge_private_deliveries")
    .select("package_sha256").eq("order_id", orderId).order("expires_at", { ascending: false }).limit(1).maybeSingle();
  if (error) return <p role="status" className="mb-4 text-amber-200">Delivery controls are unavailable.</p>;
  if (!link) return null;
  const result = await supabaseAdmin.from("nextforge_staging_delivery_email_attempts")
    .select("outcome").eq("order_id", orderId).eq("package_sha256", link.package_sha256).maybeSingle();
  return (
    <section className="mb-4 rounded-xl border border-slate-700 bg-slate-900/80 p-4">
      <h2 className="mb-2 font-semibold">Private staging delivery</h2>
      <p role="status">{result.error ? "Email status unavailable." : outcomes[result.data?.outcome] ?? "No delivery email attempt recorded."}</p>
      <form action="/api/admin/delivery-link" method="post" className="mt-3 flex flex-wrap gap-2">
        <input type="hidden" name="leadId" value={leadId} />
        <input type="hidden" name="sha256" value={link.package_sha256} />
        {paid && <button className="nf-button" name="action" value="replace">Replace link</button>}
        <button className="rounded-lg border border-slate-500 px-4 py-2" name="action" value="revoke">Revoke all links</button>
      </form>
      <p className="mt-2 text-xs text-slate-300">Replacing a link revokes previous links and displays the new link for you to copy.</p>
    </section>
  );
}
