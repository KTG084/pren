import { readFileSync } from "node:fs";
import { App, RequestError } from "octokit";
import { ApiError } from "@/lib/api";

let app: App | undefined;

// Make the App on first use, not at import. Tests and CI then need no key file.
export function githubApp(): App {
  if (!app) {
    const appId = process.env.GITHUB_APP_ID;
    const keyPath = process.env.GITHUB_APP_PRIVATE_KEY_PATH;
    if (!appId || !keyPath) {
      throw new Error("GITHUB_APP_ID or GITHUB_APP_PRIVATE_KEY_PATH is missing");
    }
    app = new App({ appId, privateKey: readFileSync(keyPath, "utf8") });
  }
  return app;
}

// Octokit makes the installation token and keeps it only in memory. Do not store it.
export function installationOctokit(installationId: number | bigint) {
  return githubApp().getInstallationOctokit(Number(installationId));
}

export type RepoRef = {
  githubInstallationId: number | bigint;
  owner: string;
  name: string;
};

const WRITE_LEVELS = new Set(["admin", "write"]);

export async function assertWriteAccess(login: string, repo: RepoRef) {
  const octokit = await installationOctokit(repo.githubInstallationId);
  try {
    const { data } = await octokit.request(
      "GET /repos/{owner}/{repo}/collaborators/{username}/permission",
      { owner: repo.owner, repo: repo.name, username: login },
    );
    // "permission" maps maintain to write, and triage to read.
    if (!WRITE_LEVELS.has(data.permission)) {
      throw new ApiError(403, "forbidden");
    }
  } catch (e) {
    if (e instanceof RequestError && e.status === 404) {
      throw new ApiError(403, "forbidden");
    }
    throw e;
  }
}