import { withAuth, ok } from "@/server/api";
import { AppError } from "@/lib/errors";
import { ingestUpload } from "@/features/upload/service";
import { MAX_FILE_BYTES } from "@/features/upload/extract";

export const runtime = "nodejs";

/** multipart/form-data with a single `file` field. */
export const POST = withAuth(async ({ userId, req }) => {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_FILE_BYTES + 4096) throw new AppError("VALIDATION_ERROR", "File is too large. Maximum size is 10 MB.");
  let form: FormData;
  try { form = await req.formData(); } catch { throw new AppError("VALIDATION_ERROR", "Upload didn't complete. Please try again."); }
  const file = form.get("file");
  if (!(file instanceof File)) throw new AppError("VALIDATION_ERROR", "Choose a PDF, DOCX or DOC file to upload.");
  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await ingestUpload(userId, { name: file.name, size: buffer.length, type: file.type, buffer });
  return ok(result, { status: 201 });
}, { limit: "ai" });
