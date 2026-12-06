import { createHmac, timingSafeEqual } from "node:crypto";

// GitHub signs the exact bytes it sent. Check them before you parse anything.
export function verifySignature(secret: string, body: string, header: string | null): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const expected = Buffer.from(
    "sha256=" + createHmac("sha256", secret).update(body, "utf8").digest("hex"),
  );
  const received = Buffer.from(header);
  // timingSafeEqual throws if the lengths differ, so compare the lengths first.
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export function isUniqueViolation(e: unknown): boolean {
  return typeof e === "object" && e !== null && "code" in e && e.code === "P2002";
}