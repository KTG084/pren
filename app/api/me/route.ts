import { apiHandler, requireUser } from "@/lib/api";

export const GET = apiHandler(async () => Response.json(await requireUser()));