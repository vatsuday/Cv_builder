import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import type { ChangePasswordInput, PreferencesInput } from "./schemas";

export async function getPreferences(userId: string) {
  const s = await db.userSettings.upsert({ where: { userId }, create: { userId }, update: {}, select: { dateFormat: true, country: true, locale: true, theme: true, aiDailyLimit: true } });
  const u = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, name: true, passwordHash: true, createdAt: true, accounts: { select: { provider: true } } } });
  return { ...s, email: u.email, name: u.name, hasPassword: Boolean(u.passwordHash), providers: u.accounts.map((a) => a.provider), memberSince: u.createdAt.toISOString() };
}

export async function updatePreferences(userId: string, input: PreferencesInput) {
  return db.userSettings.update({ where: { userId }, data: input, select: { dateFormat: true, country: true, locale: true, theme: true } });
}

export async function changePassword(userId: string, input: ChangePasswordInput) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
  if (!u.passwordHash) throw new AppError("FORBIDDEN", "This account signs in with a provider and has no password.");
  if (!(await bcrypt.compare(input.currentPassword, u.passwordHash))) throw new AppError("VALIDATION_ERROR", "Current password is incorrect.", { fieldErrors: { currentPassword: ["Current password is incorrect"] } });
  await db.user.update({ where: { id: userId }, data: { passwordHash: await bcrypt.hash(input.newPassword, 12) } });
  await db.auditLog.create({ data: { userId, action: "password.change", entity: "user", entityId: userId } });
}

/** Everything the user owns, as one JSON document (GDPR-style export). */
export async function exportUserData(userId: string) {
  const [user, profile, resumes, jobs, ats, matches, letters, portfolio, applications, conversations, linkedin, github, usage] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { id: true, email: true, name: true, createdAt: true } }),
    db.profile.findUnique({ where: { userId }, include: { educations: true, experiences: true, projects: true, skills: true, certifications: true, achievements: true, languages: true, socialLinks: true, volunteering: true, publications: true } }),
    db.resume.findMany({ where: { userId }, include: { versions: true } }),
    db.jobDescription.findMany({ where: { userId } }),
    db.atsAnalysis.findMany({ where: { userId } }),
    db.jobMatch.findMany({ where: { userId } }),
    db.coverLetter.findMany({ where: { userId } }),
    db.portfolio.findMany({ where: { userId } }),
    db.application.findMany({ where: { userId } }),
    db.aiConversation.findMany({ where: { userId }, include: { messages: true } }),
    db.linkedinProfile.findUnique({ where: { userId } }),
    db.githubProfile.findUnique({ where: { userId } }),
    db.aiUsage.findMany({ where: { userId }, select: { feature: true, model: true, inputTokens: true, outputTokens: true, createdAt: true } }),
  ]);
  await db.auditLog.create({ data: { userId, action: "data.export", entity: "user", entityId: userId } });
  return { exportedAt: new Date().toISOString(), user, profile, resumes, jobDescriptions: jobs, atsAnalyses: ats, jobMatches: matches, coverLetters: letters, portfolio, applications, aiConversations: conversations, linkedin, github, aiUsage: usage };
}

/** Permanent deletion. Cascades remove every owned row. */
export async function deleteAccount(userId: string, password: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
  if (u.passwordHash && !(await bcrypt.compare(password, u.passwordHash))) throw new AppError("VALIDATION_ERROR", "Password is incorrect.", { fieldErrors: { password: ["Password is incorrect"] } });
  await db.auditLog.create({ data: { userId: null, action: "account.delete", entity: "user", entityId: userId } });
  await db.user.delete({ where: { id: userId } });
  logger.info({ userId }, "account deleted");
}
