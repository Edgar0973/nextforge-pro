import "server-only";

export type FormFields = Record<string, number>;
export type ParsedForm =
  | { ok: true; fields: Record<string, string> }
  | { ok: false; status: 400 | 413 | 415; error: string };

const MAX_JSON_BYTES = 24 * 1024;

export async function readFormJson(request: Request, schema: FormFields): Promise<ParsedForm> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!/^application\/json(?:\s*;|\s*$)/i.test(contentType)) {
    return { ok: false, status: 415, error: "Content-Type must be application/json." };
  }
  const declaredLength = Number(request.headers.get("content-length") || "0");
  if (declaredLength > MAX_JSON_BYTES) return { ok: false, status: 413, error: "Request body too large." };
  let raw: string;
  try { raw = await request.text(); } catch { return { ok: false, status: 400, error: "Invalid request body." }; }
  if (Buffer.byteLength(raw, "utf8") > MAX_JSON_BYTES) return { ok: false, status: 413, error: "Request body too large." };
  let data: unknown;
  try { data = JSON.parse(raw); } catch { return { ok: false, status: 400, error: "Invalid JSON." }; }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { ok: false, status: 400, error: "Request body must be a JSON object." };
  }
  const input = data as Record<string, unknown>;
  const fields: Record<string, string> = {};
  for (const [field, maxLength] of Object.entries(schema)) {
    const value = input[field];
    if (value === undefined || value === null) { fields[field] = ""; continue; }
    if (typeof value !== "string") return { ok: false, status: 400, error: `Invalid ${field}: must be text.` };
    const trimmed = value.trim();
    if (trimmed.length > maxLength) return { ok: false, status: 400, error: `${field} is too long.` };
    fields[field] = trimmed;
  }
  if (fields.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) {
    return { ok: false, status: 400, error: "Invalid email address." };
  }
  return { ok: true, fields };
}
