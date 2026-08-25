import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";

/* Text extraction per format. Each parser is isolated so a failure maps to a friendly error. */

export type SupportedKind = "pdf" | "docx" | "doc";

export const SUPPORTED: Record<SupportedKind, { ext: string[]; mime: string[]; label: string }> = {
  pdf: { ext: ["pdf"], mime: ["application/pdf"], label: "PDF" },
  docx: { ext: ["docx"], mime: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"], label: "DOCX" },
  doc: { ext: ["doc"], mime: ["application/msword"], label: "DOC" },
};
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** Detect kind from magic bytes first, then extension. Returns null when unsupported. */
export function detectKind(buf: Buffer, filename: string): SupportedKind | null {
  const ext = filename.toLowerCase().split(".").pop() ?? "";
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") return "pdf";
  const isZip = buf[0] === 0x50 && buf[1] === 0x4b;               // PK.. (docx is a zip)
  const isOle = buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0; // legacy .doc container
  if (isZip && ext === "docx") return "docx";
  if (isOle && ext === "doc") return "doc";
  return null;
}

export async function extractText(buf: Buffer, kind: SupportedKind): Promise<string> {
  try {
    if (kind === "pdf") {
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: new Uint8Array(buf) });
      try {
        const res = await parser.getText();
        return normalize(res.text);
      } finally {
        await parser.destroy().catch(() => {});
      }
    }
    if (kind === "docx") {
      const mammoth = await import("mammoth");
      const res = await mammoth.extractRawText({ buffer: buf });
      return normalize(res.value);
    }
    const WordExtractor = (await import("word-extractor")).default;
    const doc = await new WordExtractor().extract(buf);
    return normalize(doc.getBody());
  } catch (e) {
    if ((e as Error)?.name === "PasswordException") throw new AppError("VALIDATION_ERROR", "This PDF is password-protected. Remove the password and upload again.");
    logger.warn({ err: (e as Error)?.message, kind }, "text extraction failed");
    throw new AppError("VALIDATION_ERROR", `We couldn't read this ${SUPPORTED[kind].label} file. It may be corrupted or contain only images. Try exporting it again or uploading a different format.`);
  }
}

function normalize(t: string): string {
  return t.replace(/\r\n?/g, "\n").replace(/[ \t ]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}
