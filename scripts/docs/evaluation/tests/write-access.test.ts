import { beforeEach, describe, expect, it, vi } from "vitest";

const { request } = vi.hoisted(() => ({ request: vi.fn() }));

vi.mock("octokit", () => ({
  App: class {
    getInstallationOctokit = async () => ({ request });
  },
  RequestError: class RequestError extends Error {
    constructor(
      message: string,
      public status: number,
    ) {
      super(message);
    }
  },
}));
vi.mock("node:fs", () => ({ readFileSync: () => "fake-key" }));
vi.mock("@/auth", () => ({ auth: vi.fn() }));

import { RequestError } from "octokit";
import { ApiError } from "@/lib/api";
import { assertWriteAccess } from "@/lib/github";

const repo = { githubInstallationId: 1, owner: "KTG084", name: "repopilot-playground" };

describe("assertWriteAccess", () => {
  beforeEach(() => {
    process.env.GITHUB_APP_ID = "1";
    process.env.GITHUB_APP_PRIVATE_KEY_PATH = "fake.pem";
    request.mockReset();
  });

  it("denies a user with read permission", async () => {
    request.mockResolvedValue({ data: { permission: "read" } });
    const err = await assertWriteAccess("reader", repo).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(403);
  });

  it("allows a user with write permission", async () => {
    request.mockResolvedValue({ data: { permission: "write" } });
    await expect(assertWriteAccess("writer", repo)).resolves.toBeUndefined();
  });

  it("denies a user who is not a collaborator (404)", async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    request.mockRejectedValue(new (RequestError as any)("Not Found", 404));
    const err = await assertWriteAccess("stranger", repo).catch((e) => e);
    expect(err.status).toBe(403);
  });
});