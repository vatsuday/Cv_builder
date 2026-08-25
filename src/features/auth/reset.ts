import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { sendMail } from "@/lib/mail";
import { logger } from "@/lib/logger";

export const forgotSchema = z.object({ email: z.string().trim().email("Enter a valid email").max(254) });
export const resetSchema = z.object({
  email: z.string().trim().email().max(254),
  token: z.string().min(20).max(200),
  password: z.string().min(8, "Use at least 8 characters").max(128).regex(/[A-Za-z]/, "Include at least one letter").regex(/[0-9]/, "Include at least one number"),
});

const TTL_MS = 60 * 60 * 1000;
const hash = (t: string) => createHash("sha256").update(t).digest("hex");

/** Always resolves the same way whether or not the email exists (no account enumeration). */
export async function requestPasswordReset(email: string, origin: string): Promise<{ echo?: string }> {
  const e = email.toLowerCase();
  const user = await db.user.findUnique({ where: { email: e }, select: { id: true, passwordHash: true } });
  if (!user?.passwordHash) return {};
  const token = randomBytes(32).toString("base64url");
  await db.verificationToken.deleteMany({ where: { identifier: `reset:${e}` } });
  await db.verificationToken.create({ data: { identifier: `reset:${e}`, token: hash(token), expires: new Date(Date.now() + TTL_MS) } });
  const link = `${origin}/reset?token=${token}&email=${encodeURIComponent(e)}`;
  const res = await sendMail({ to: e, subject: "Reset your CareerOS password", text: `Reset your password using this link (valid for 1 hour):\n\n${link}\n\nIf you didn't ask for this, ignore this email.` });
  await db.auditLog.create({ data: { userId: user.id, action: "password.reset.request", entity: "user", entityId: user.id } });
  return { echo: res.echo ? link : undefined };
}

export async function resetPassword(email: string, token: string, password: string) {
  const e = email.toLowerCase();
  const row = await db.verificationToken.findFirst({ where: { identifier: `reset:${e}`, token: hash(token) } });
  if (!row || row.expires < new Date()) throw new AppError("VALIDATION_ERROR", "This reset link is invalid or has expired. Request a new one.");
  const user = await db.user.findUnique({ where: { email: e }, select: { id: true } });
  if (!user) throw new AppError("VALIDATION_ERROR", "This reset link is invalid or has expired. Request a new one.");
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(password, 12) } });
  await db.verificationToken.deleteMany({ where: { identifier: `reset:${e}` } });
  await db.auditLog.create({ data: { userId: user.id, action: "password.reset", entity: "user", entityId: user.id } });
  logger.info({ userId: user.id }, "password reset");
}
