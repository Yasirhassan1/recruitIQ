import { z } from "zod";
import { USER_ROLES } from "./types";

// Mirrors the API's validation (app/schemas/auth.py) so users see errors
// before a round trip. The API remains the source of truth.
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
const EMAIL_MAX_LENGTH = 320;
const FULL_NAME_MAX_LENGTH = 120;

const emailSchema = z
	.string()
	.trim()
	.min(1, "Email is required")
	.max(EMAIL_MAX_LENGTH, "Email is too long")
	.pipe(z.email("Enter a valid email address"));

export const newPasswordSchema = z
	.string()
	.min(
		PASSWORD_MIN_LENGTH,
		`Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
	)
	.max(
		PASSWORD_MAX_LENGTH,
		`Password must be at most ${PASSWORD_MAX_LENGTH} characters`,
	)
	.regex(/\p{L}/u, "Password must contain at least one letter")
	.regex(/\p{Nd}/u, "Password must contain at least one number");

export const fullNameSchema = z
	.string()
	.trim()
	.min(1, "Full name is required")
	.max(FULL_NAME_MAX_LENGTH, "Full name is too long");

export const loginSchema = z.object({
	email: emailSchema,
	password: z.string().min(1, "Password is required"),
});

export const registerSchema = z
	.object({
		fullName: fullNameSchema,
		email: emailSchema,
		role: z.enum(USER_ROLES, { error: "Choose an account type" }),
		password: newPasswordSchema,
		confirmPassword: z.string().min(1, "Confirm your password"),
	})
	.refine((values) => values.password === values.confirmPassword, {
		path: ["confirmPassword"],
		message: "Passwords do not match",
	});

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
