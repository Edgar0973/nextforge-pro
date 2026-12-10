import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { brevoCredentials, sendTransactionalEmail } from "@/lib/communications/brevo";
import { liveDeliveryOrigin } from "@/lib/liveDelivery";
import { tokenHash } from "@/lib/privateQuote";

export async function dispatchLiveDelivery(db: SupabaseClient, order: string, digest: string, register = false) {
  if (!brevoCredentials(process.env)) return { status: 503, message: "Delivery email is temporarily unavailable." };
  const archive = await db.storage.from("nextforge-live-deliveries").download(`${order}/${digest}.zip`);
  if (archive.error || !archive.data || archive.data.size > 20 * 1024 * 1024 ||
      createHash("sha256").update(new Uint8Array(await archive.data.arrayBuffer())).digest("hex") !== digest) {
    return { status: 503, message: "Package verification failed." };
  }
  if (register) {
    const result = await db.rpc("nextforge_register_live_delivery_package", { p_order_id: order, p_digest: digest });
    if (result.error) return { status: 503, message: "Could not register the delivery package." };
    if (result.data !== true) return { status: 409, message: "The order is ineligible or a different package is already registered." };
  }
  const token = randomBytes(32).toString("base64url");
  const hash = tokenHash(token);
  const claimed = await db.rpc("nextforge_claim_live_delivery_mail", {
    p_order_id: order, p_digest: digest, p_token_hash: hash,
  });
  if (claimed.error) return { status: 503, message: "Could not register the delivery email." };
  if (typeof claimed.data !== "string") return { status: 409, message: "Delivery is not ready or an email was already attempted." };

  const mail = await sendTransactionalEmail({
    to: [claimed.data],
    subject: "Your NextForge Pro delivery is ready",
    text: `Download your approved project package: ${liveDeliveryOrigin}/delivery/${token}\n\nThis private link expires within 24 hours.`,
    replyTo: "support@nextforgepro.com",
  });
  const accepted = mail.ok && mail.transport === "brevo";
  const recorded = await db.from("nextforge_live_delivery_mail")
    .update({ outcome: accepted ? "accepted" : "unconfirmed" }).eq("token_sha256", hash);
  if (recorded.error) return { status: 503, message: "The email outcome could not be recorded. Check Brevo before retrying." };
  return accepted ? { status: 202, message: "Brevo accepted the delivery email." } :
    { status: 502, message: "Delivery email was unconfirmed. Check Brevo before retrying." };
}
