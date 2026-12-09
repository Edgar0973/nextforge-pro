import { readFormJson } from "@/lib/formValidation";
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { LeadRecord } from "@/lib/leadNotifications";
import { notifyLead } from "@/lib/notifyLead";

export const runtime = "nodejs";

function requestId() {
  return `${Date.now().toString(36)}-${Math.random().toString(16).slice(2)}`;
}

export async function POST(req: NextRequest) {
  const reqId = requestId();
  const pfx = `[/api/billing:${reqId}]`;

  if (!supabaseAdmin) {
    return NextResponse.json({ success: false, error: "Service temporarily unavailable." }, { status: 503 });
  }
  const supabase = supabaseAdmin;

  const parsed = await readFormJson(req, { name: 120, email: 254, company: 180, invoiceNumber: 120, message: 10000, sourcePage: 180 });
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }
  const body = parsed.fields;

  const name = (body.name ?? "").trim();
  const email = (body.email ?? "").trim();
  const company = (body.company ?? "").trim();
  const invoiceNumber = (body.invoiceNumber ?? "").trim();
  const message = (body.message ?? "").trim();
  const sourcePage = (body.sourcePage ?? "").trim();

  // Require only the fields marked required in the public form.
  if (
    !name ||
    !email ||
    !message ||
    !sourcePage
  ) {
    return NextResponse.json(
      {
        success: false,
        error:
          "Missing required fields. Required: name, email, message, sourcePage.",
      },
      { status: 400 }
    );
  }

  const combinedMessage = invoiceNumber ? `Invoice: ${invoiceNumber}\n\n${message}` : message;

  const insertPayload = {
    type: "billing" as const,
    name,
    email,
    company,
    invoice_number: invoiceNumber,
    message: combinedMessage,
    source_page: sourcePage,
    status: "open" as const,
    status_changed_at: new Date().toISOString(),
    status_changed_by: null,
    user_agent: req.headers.get("user-agent"),
    ip: req.headers.get("x-forwarded-for"),
  };

  const { data, error } = await supabase
    .from("billing_requests")
    .insert([insertPayload])
    .select()
    .single();

  if (error || !data) {
    console.error(`${pfx} Supabase insert error:`, error);
    return NextResponse.json(
      { success: false, error: "Failed to submit billing request" },
      { status: 500 }
    );
  }

  const lead: LeadRecord = {
    id: data.id,
    type: data.type,
    name: data.name,
    email: data.email,
    company: data.company,
    project_type: null,
    budget: null,
    timeline: null,
    message: data.message,
    source_page: data.source_page,
    created_at: data.created_at ?? new Date().toISOString(),
  };

  try {
    await notifyLead({
      lead,
      formType: "billing",
      requestId: reqId,
    });
  } catch (e) {
    console.error(`${pfx} notifyLead error:`, e);
  }

  return NextResponse.json({ success: true });
}
