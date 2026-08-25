import { z } from "zod";
import { withAuth, ok, parseBody } from "@/server/api";
import { applicationSchema } from "@/features/applications/schemas";
import { deleteApplication, updateApplication } from "@/features/applications/service";
import { pickProvided } from "@/lib/utils";

export const PATCH = withAuth(async ({ userId, req, params }) => {
  const raw = await parseBody(req, z.record(z.string(), z.unknown()));
  const input = pickProvided(raw, applicationSchema.partial().parse(raw));
  return ok(await updateApplication(userId, params.id, input));
});

export const DELETE = withAuth(async ({ userId, params }) => {
  await deleteApplication(userId, params.id);
  return ok({ deleted: true });
});
