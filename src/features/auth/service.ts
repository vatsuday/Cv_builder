import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import type { RegisterInput } from "./schemas";

export async function registerUser(input: RegisterInput) {
  const email = input.email.toLowerCase();
  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) throw new AppError("CONFLICT", "An account with this email already exists.");

  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await db.user.create({
    data: {
      name: input.name,
      email,
      passwordHash,
      settings: { create: {} },
    },
    select: { id: true, email: true, name: true },
  });
  await db.auditLog.create({ data: { userId: user.id, action: "register", entity: "user", entityId: user.id } });
  logger.info({ userId: user.id }, "user registered");
  return user;
}
