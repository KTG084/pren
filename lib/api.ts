import { auth } from "@/auth";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) throw new ApiError(401, "unauthorized");
  return { id: session.user.id, login: session.user.login ?? null };
}

export function apiHandler(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    try {
      return await fn(req);
    } catch (e) {
      if (e instanceof ApiError) {
        return Response.json({ error: e.code }, { status: e.status });
      }
      throw e;
    }
  };
}