// lib/notifyLead.ts
import "server-only";

import { sendTransactionalSms } from "@/lib/communications/brevo";
import {
  sendLeadNotification,
  sendLeadReceipt,
  type LeadRecord,
} from "@/lib/leadNotifications";

function requestIdFallback() {
  return `${Date.now().toString(36)}-${Math.random().toString(16).slice(2)}`;
}

function withTimeout<T>(
  label: string,
  ms: number,
  promiseFactory: () => Promise<T>
): Promise<T> {
  let timeout: NodeJS.Timeout | null = null;

  const timeoutPromise = new Promise<T>((_, reject) => {
    timeout = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
  });

  return Promise.race([promiseFactory(), timeoutPromise]).finally(() => {
    if (timeout) clearTimeout(timeout);
  });
}

type NotifyLeadParams = {
  lead: LeadRecord;
  formType: "contact" | "quote" | "billing" | "support";
  requestId?: string;
};

type NamedTaskResult =
  | { task: string; ok: true }
  | { task: string; ok: false; error: string };

export async function notifyLead({
  lead,
  formType,
  requestId,
}: NotifyLeadParams) {
  const reqId = requestId ?? requestIdFallback();
  const pfx = `[notifyLead:${reqId}]`;

  console.log(`${pfx} START`, {
    leadId: lead.id,
    formType,
    email: lead.email,
  });

  const taskEntries: Array<{
    task: "internalEmail" | "customerReceipt";
    promise: Promise<void>;
  }> = [
    {
      task: "internalEmail",
      promise: withTimeout("sendLeadNotification", 25_000, async () => {
        console.log(`${pfx} Internal email START`, {
          leadId: lead.id,
          type: lead.type,
          email: lead.email,
        });

        await sendLeadNotification(lead, { requestId: reqId });

        console.log(`${pfx} Internal email OK`, {
          leadId: lead.id,
          type: lead.type,
        });
      }),
    },
    {
      task: "customerReceipt",
      promise: withTimeout("sendLeadReceipt", 25_000, async () => {
        console.log(`${pfx} Customer receipt START`, {
          leadId: lead.id,
          to: lead.email,
        });

        await sendLeadReceipt(lead, { requestId: reqId });

        console.log(`${pfx} Customer receipt OK`, {
          leadId: lead.id,
          to: lead.email,
        });
      }),
    },
  ];

  const sms = sendTransactionalSms();
  if (sms.reason !== "sms-not-authorized") {
    throw new Error("NextForge Pro refused an unexpected SMS result.");
  }

  const results = await Promise.allSettled(
    taskEntries.map(async ({ task, promise }) => {
      await promise;
      return task;
    })
  );

  const summary: NamedTaskResult[] = results.map((result, index) => {
    const task = taskEntries[index]?.task ?? `task-${index}`;

    if (result.status === "fulfilled") {
      return { task, ok: true };
    }

    return {
      task,
      ok: false,
      error: result.reason?.message ?? String(result.reason),
    };
  });

  console.log(`${pfx} allSettled summary:`, summary);

  return { requestId: reqId, summary };
}