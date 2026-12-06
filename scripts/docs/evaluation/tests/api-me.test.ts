import { describe, expect, it, vi } from "vitest";

vi.mock("@/auth", () => ({ auth: vi.fn().mockResolvedValue(null) }));

import { GET } from "@/app/api/me/route";

describe("GET /api/me", () => {
  it("returns 401 for a guest", async () => {
    const res = await GET(new Request("http://localhost/api/me"));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
  });
});