import { createHmac, timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";

export function verifyStripeSignature(body, header, secret, now = Date.now()) {
  const entries = (header ?? "").split(",");
  const times = entries.filter(value => value.startsWith("t=")).map(value => value.slice(2));
  if (times.length !== 1 || !/^\d{10}$/.test(times[0]) ||
      Math.abs(now - Number(times[0]) * 1000) > 300000) return false;
  const expected = createHmac("sha256", secret).update(times[0] + ".").update(body).digest();
  return entries.some(value => /^v1=[a-f0-9]{64}$/.test(value) &&
    timingSafeEqual(expected, Buffer.from(value.slice(3), "hex")));
}
