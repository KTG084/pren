import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { saved, create, handle } = vi.hoisted(() => {
  const saved = new Set<string>();
  return {
    saved,
    // Acts like the primary key: a second insert of the same id fails with P2002.
    create: vi.fn(async ({ data }: { data: { deliveryId: string } }) => {
      if (saved.has(data.deliveryId)) throw Object.assign(new Error("dup"), { code: "P2002" });
      saved.add(data.deliveryId);
    }),
    handle: vi.fn(),
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: { webhookDelivery: { create, delete: vi.fn() } },
}));
vi.mock("@/lib/webhook-handlers", () => ({ handleGithubEvent: handle }));

import { POST } from "@/app/api/webhooks/github/route";

const SECRET = "test-secret";
const body = JSON.stringify({ action: "opened" });

function sign(payload: string, secret = SECRET) {
  return "sha256=" + createHmac("sha256", secret).update(payload).digest("hex");
}

function makeReq(signature: string, deliveryId = "d-1") {
  return new Request("http://localhost/api/webhooks/github", {
    method: "POST",
    body,
    headers: {
      "x-hub-signature-256": signature,
      "x-github-delivery": deliveryId,
      "x-github-event": "issues",
    },
  });
}

describe("POST /api/webhooks/github", () => {
  beforeEach(() => {
    process.env.GITHUB_WEBHOOK_SECRET = SECRET;
    saved.clear();
    create.mockClear();
    handle.mockClear();
  });

  it("returns 401 for a bad signature", async () => {
    const res = await POST(makeReq(sign(body, "wrong-secret")));
    expect(res.status).toBe(401);
    expect(create).not.toHaveBeenCalled();
    expect(handle).not.toHaveBeenCalled();
  });

  it("returns 401 when the signature header is missing", async () => {
    const res = await POST(makeReq(""));
    expect(res.status).toBe(401);
  });

  it("saves and handles the same delivery only once", async () => {
    const first = await POST(makeReq(sign(body)));
    const second = await POST(makeReq(sign(body)));

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual({ ok: true, duplicate: true });
    expect(saved.size).toBe(1);
    expect(handle).toHaveBeenCalledTimes(1);
  });
});