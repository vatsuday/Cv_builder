import { withAuth } from "@/server/api";
import { getCoverLetter } from "@/features/cover-letter/service";
import { renderCoverLetterPdf } from "@/features/cover-letter/pdf";
import { getFullProfile } from "@/features/profile/service";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";

export const GET = withAuth(async ({ userId, params, req }) => {
  const [letter, profile] = await Promise.all([getCoverLetter(userId, params.id), getFullProfile(userId)]);
  const b = profile.basics;
  let pdf: Buffer;
  try {
    pdf = await renderCoverLetterPdf({ name: [b.firstName, b.lastName].filter(Boolean).join(" ") || "Cover letter", contact: [b.email, b.phone, [b.city, b.country].filter(Boolean).join(", ")].filter(Boolean), content: letter.content });
  } catch (err) {
    logger.error({ err, letterId: letter.id }, "cover letter pdf failed");
    throw new AppError("INTERNAL_ERROR", "We couldn't generate the PDF. Please try again.");
  }
  const download = req.nextUrl.searchParams.get("download") === "1";
  const filename = (letter.title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_") || "cover_letter").slice(0, 80);
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${filename}.pdf"`, "Cache-Control": "private, no-store" } });
});
