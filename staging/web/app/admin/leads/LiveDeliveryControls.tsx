import { liveDeliveryEnabled, liveDeliveryOrigin } from "@/lib/liveDelivery";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export default async function LiveDeliveryControls({ leadId, orderId }: { leadId: string; orderId: string }) {
  if (!liveDeliveryEnabled(liveDeliveryOrigin) || process.env.NF_LIVE_DELIVERY_EMAIL !== "1" || !supabaseAdmin) return null;
  const pkg = await supabaseAdmin.from("nextforge_live_delivery_packages")
    .select("package_sha256").eq("order_id", orderId).maybeSingle();
  if (pkg.error) return <p role="status">Delivery package status is unavailable.</p>;
  if (!pkg.data) return <p role="status">Waiting for the approved delivery package to be registered.</p>;
  const attempt = await supabaseAdmin.from("nextforge_live_delivery_mail")
    .select("outcome").eq("order_id", orderId).eq("package_sha256", pkg.data.package_sha256).maybeSingle();
  return (
    <section className="mb-4 rounded-xl border border-slate-700 bg-slate-900/80 p-4">
      <h2 className="mb-2 font-semibold">Customer delivery email</h2>
      {attempt.error ? <p role="status">Delivery email status is unavailable.</p> :
      attempt.data ? <p role="status">{attempt.data.outcome === "accepted" ?
        "Brevo accepted the delivery email." : "Delivery email is unconfirmed. Check Brevo before sending again."}</p> :
        <form action="/api/admin/live-delivery-mail" method="post">
          <input type="hidden" name="leadId" value={leadId} />
          <button className="nf-button">Send approved package</button>
        </form>}
    </section>
  );
}
