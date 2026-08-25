import { z } from "zod";

export const preferencesSchema = z.object({
  dateFormat: z.enum(["MMM yyyy", "MM/yyyy", "yyyy-MM"]).optional(),
  country: z.string().trim().max(2).optional(),
  locale: z.enum(["en", "en-IN", "en-GB", "en-US"]).optional(),
  theme: z.enum(["system", "light", "dark"]).optional(),
});
export type PreferencesInput = z.infer<typeof preferencesSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password"),
  newPassword: z.string().min(8, "Use at least 8 characters").max(128).regex(/[A-Za-z]/, "Include at least one letter").regex(/[0-9]/, "Include at least one number"),
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Enter your password to confirm"),
  confirm: z.literal("DELETE", { message: 'Type DELETE to confirm' }),
});
