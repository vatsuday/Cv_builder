import { withAuth } from "@/server/api";
import { getResumeData } from "@/features/resume/service";
import { renderResumePdf } from "@/features/resume/pdf";
import { resolveTemplateId, TEMPLATES } from "@/features/resume/schemas";
import { logger } from "@/lib/logger";
import { AppError } from "@/lib/errors";

export const runtime = "nodejs";

function safeFilename(s: string) {
  return (s.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_") || "resume").slice(0, 80);
}

export const GET = withAuth(async ({ userId, params, req }) => {
  const { resume, data } = await getResumeData(userId, params.id);
  // ?template= previews any template with the user's real data without saving the choice.
  const requested = req.nextUrl.searchParams.get("template");
  const templateId = resolveTemplateId(TEMPLATES.some((t) => t.id === requested) && requested ? requested : resume.templateId);
  const started = Date.now();
  let pdf: Buffer;
  try {
    pdf = await renderResumePdf(data, templateId);
  } catch (err) {
    logger.error({ err, resumeId: resume.id }, "pdf render failed");
    throw new AppError("INTERNAL_ERROR", "We couldn't generate the PDF. Please try again.");
  }
  logger.info({ resumeId: resume.id, bytes: pdf.length, ms: Date.now() - started }, "pdf rendered");
  const download = req.nextUrl.searchParams.get("download") === "1";
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeFilename(resume.title)}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
});
