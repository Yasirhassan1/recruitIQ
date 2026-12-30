import { z } from "zod";
import { fullNameSchema, newPasswordSchema } from "../auth/schemas";

export const accountDetailsSchema = z.object({ fullName: fullNameSchema });

export const changePasswordSchema = z
	.object({
		currentPassword: z.string().min(1, "Enter your current password"),
		newPassword: newPasswordSchema,
		confirmPassword: z.string().min(1, "Confirm your new password"),
	})
	.refine((values) => values.newPassword === values.confirmPassword, {
		path: ["confirmPassword"],
		message: "Passwords do not match",
	})
	.refine((values) => values.newPassword !== values.currentPassword, {
		path: ["newPassword"],
		message: "New password must be different from the current one",
	});

export type AccountDetailsFormValues = z.infer<typeof accountDetailsSchema>;
export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;
