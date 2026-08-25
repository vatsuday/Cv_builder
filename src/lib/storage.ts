import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

/* Private file storage on disk. Paths are generated server-side (never from user input) and
   scoped per user. STORAGE_DIR can point at a mounted volume in production. */

const ROOT = path.resolve(process.env.STORAGE_DIR ?? path.join(process.cwd(), "storage"));

function safeJoin(rel: string) {
  const abs = path.resolve(ROOT, rel);
  if (!abs.startsWith(ROOT + path.sep)) throw new Error("Invalid storage path");
  return abs;
}

export async function saveUpload(userId: string, ext: string, data: Buffer): Promise<string> {
  const rel = path.join("uploads", userId, `${randomBytes(12).toString("hex")}.${ext.replace(/[^a-z0-9]/gi, "")}`);
  const abs = safeJoin(rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, data, { flag: "wx" });
  return rel.split(path.sep).join("/");
}

export const readUpload = (rel: string) => readFile(safeJoin(rel));

export async function deleteUpload(rel: string) {
  try { await unlink(safeJoin(rel)); } catch { /* already gone */ }
}
