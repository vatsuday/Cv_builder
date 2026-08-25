import { withAuth, ok, parseBody } from "@/server/api";
import { evaluateAnswer, evaluateSchema } from "@/features/career/service";

export const POST = withAuth(async ({ userId, req }) => {
  const { question, answer } = await parseBody(req, evaluateSchema);
  return ok(await evaluateAnswer(userId, question, answer));
}, { limit: "ai" });
