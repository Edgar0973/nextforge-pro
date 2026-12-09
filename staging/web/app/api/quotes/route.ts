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
  const pfx = `[/api/quotes:${reqId}]`;

  if (!supabaseAdmin) {
    return NextResponse.json(
      {
        error:
          "Server configuration error: Supabase credentials are missing. Please try again later.",
      },
      { status: 500 }
    );
  }

  const parsed = await readFormJson(req, { name: 120, email: 254, company: 180, projectType: 120, budget: 120, timeline: 120, projectDetails: 10000, details: 10000, message: 10000, sourcePage: 180 });
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  }
  const body = parsed.fields;

  const name = (body.name ?? "").trim();
  const email = (body.email ?? "").trim();
  const company = (body.company ?? "").trim();
  const projectType = (body.projectType ?? "").trim();
  const budget = (body.budget ?? "").trim();
  const timeline = (body.timeline ?? "").trim();
  const sourcePage = (body.sourcePage ?? "").trim();

  const rawDetails = body.projectDetails || body.details || body.message || "";
  const projectDetails = typeof rawDetails === "string" ? rawDetails.trim() : "";


  // Require only the fields marked required in the public form.
  if (
    !name ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !projectDetails ||
    !sourcePage
  ) {
    return NextResponse.json(
      {
        error:
          "Enter a contact name, a valid email address, and project details.",
      },
      { status: 400 }
    );
  }

  const insertPayload = {
    type: "quote",
    name,
    email,
    company,
    project_type: projectType,
    budget,
    timeline,
    message: projectDetails,
    source_page: sourcePage,
    user_agent: req.headers.get("user-agent"),
    ip: req.headers.get("x-forwarded-for"),
  };

  const { data, error } = await supabaseAdmin
    .from("leads")
    .insert(insertPayload)
    .select()
    .maybeSingle();

  if (error) {
    console.error(`${pfx} Supabase insert error:`, error);
    return NextResponse.json(
      { error: "Failed to save quote request. Please try again." },
      { status: 500 }
    );
  }

  if (data) {
    const lead = data as unknown as LeadRecord;

    try {
      await notifyLead({
        lead,
        formType: "quote",
        requestId: reqId,
      });
    } catch (e) {
      console.error(`${pfx} notifyLead error:`, e);
    }
  }

  return NextResponse.json({ success: true }, { status: 200 });
}
