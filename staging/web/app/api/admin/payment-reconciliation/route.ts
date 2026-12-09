import "server-only";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { testPaymentsEnabled } from "@/lib/quoteClearance";
import { formatInNJ } from "@/lib/datetime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

function csvCell(value: string | number) {
  const cell = String(value);
  const safe = /^[\s]*[=+\-@]|^[\t\r\n]/.test(cell) ? "'" + cell : cell;
  return '"' + safe.replaceAll('"', '""') + '"';
}

// The /api/admin matcher authenticates this read-only export.
export async function GET() {
  if (!testPaymentsEnabled || process.env.VERCEL_ENV === "production") {
    return NextResponse.json({ error: "Test payment export is unavailable." }, { status: 404, headers });
  }
  const db = supabaseAdmin;
  const unavailable = () => NextResponse.json({ error: "Unable to export test payments." }, { status: 503, headers });
  if (!db) return unavailable();
  const batchSize = 100;
  const rows: (string | number)[][] = [
    ["Payment intent", "Checkout session", "Amount (minor units)", "Currency", "Confirmed (Eastern time)", "Payment status"],
  ];
  let after = "";
  for (;;) {
    const query = db.from("nextforge_test_payments")
      .select("payment_intent,checkout_session,amount_cents,currency,confirmed_at")
      .order("payment_intent").limit(batchSize);
    const { data, error } = await (after ? query.gt("payment_intent", after) : query);
    if (error || !data) return unavailable();
    if (!data.length) break;
    const intents = data.map(payment => payment.payment_intent);
    const holds = await db.from("nextforge_test_payment_holds").select("payment_intent").in("payment_intent", intents);
    if (holds.error) return unavailable();
    const held = new Set((holds.data ?? []).map(row => row.payment_intent));
    for (const payment of data) {
      rows.push([
        payment.payment_intent, payment.checkout_session, payment.amount_cents, payment.currency.toUpperCase(),
        formatInNJ(payment.confirmed_at), held.has(payment.payment_intent) ? "On hold" : "Verified",
      ]);
    }
    if (data.length < batchSize) break;
    after = intents[intents.length - 1];
  }
  return new NextResponse(rows.map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n", {
    headers: {
      ...headers,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="nextforge-stripe-test-payment-reconciliation.csv"',
    },
  });
}
