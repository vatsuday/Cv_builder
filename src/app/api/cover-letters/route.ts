import { withAuth, ok, parseBody } from "@/server/api";
import { generateSchema } from "@/features/cover-letter/schemas";
import { generateCoverLetter, listCoverLetters } from "@/features/cover-letter/service";

export const GET = withAuth(async ({ userId }) => ok(await listCoverLetters(userId)));

export const POST = withAuth(async ({ userId, req }) => {
  const input = await parseBody(req, generateSchema);
  return ok(await generateCoverLetter(userId, input), { status: 201 });
}, { limit: "ai" });
