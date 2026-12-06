import { prisma } from "@/lib/prisma";
import { log } from "@/lib/log";
import { isUniqueViolation, verifySignature } from "@/lib/webhook";
import { handleGithubEvent } from "@/lib/webhook-handlers";

// No requireUser() here. GitHub calls this route, and the signature is the authentication.
export async function POST(req: Request) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret) throw new Error("GITHUB_WEBHOOK_SECRET is missing");

  // 1. Raw body first. Do not call req.json() before the check.
  const body = await req.text();

  // 2. Signature.
  if (!verifySignature(secret, body, req.headers.get("x-hub-signature-256"))) {
    return Response.json({ error: "bad_signature" }, { status: 401 });
  }

  const deliveryId = req.headers.get("x-github-delivery");
  const event = req.headers.get("x-github-event");
  if (!deliveryId || !event) {
    return Response.json({ error: "missing_headers" }, { status: 400 });
  }

  // 3. Dedupe. The primary key rejects a second insert of the same delivery.
  try {
    await prisma.webhookDelivery.create({ data: { deliveryId, event } });
  } catch (e) {
    if (isUniqueViolation(e)) {
      log.info("webhook duplicate", { deliveryId, event });
      return Response.json({ ok: true, duplicate: true });
    }
    throw e;
  }

  // 4. Parse and handle.
  try {
    await handleGithubEvent(event, JSON.parse(body));
  } catch (e) {
    // Remove the dedupe row, so a GitHub redelivery can try again.
    await prisma.webhookDelivery.delete({ where: { deliveryId } }).catch(() => {});
    log.error("webhook failed", { deliveryId, event, message: (e as Error).message });
    return Response.json({ error: "handler_failed" }, { status: 500 });
  }

  return Response.json({ ok: true });
}