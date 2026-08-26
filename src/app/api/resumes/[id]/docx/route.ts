import { withAuth } from "@/server/api";
import { getResumeData } from "@/features/resume/service";
import { renderResumeDocx } from "@/features/resume/docx";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";

function safeName(s: string) { return (s.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_") || "resume").slice(0, 80); }

export const GET = withAuth(async ({ userId, params, req }) => {
  const { resume, data } = await getResumeData(userId, params.id);
  let buf: Buffer;
  try { buf = await renderResumeDocx(data, resume.templateId); }
  catch (err) { logger.error({ err, resumeId: resume.id }, "docx render failed"); throw new AppError("INTERNAL_ERROR", "We couldn't generate the DOCX. Please try again."); }
  const download = req.nextUrl.searchParams.get("download") === "1";
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName(resume.title)}.docx"`,
      "Cache-Control": "private, no-store",
    },
  });
});
