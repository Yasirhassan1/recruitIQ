import { describe, expect, it } from "vitest";
import { accountDetailsSchema, changePasswordSchema } from "./schemas";

function passwordErrors(values: {
	currentPassword: string;
	newPassword: string;
	confirmPassword: string;
}) {
	const result = changePasswordSchema.safeParse(values);
	// The first message for each field, as the form shows it.
	const errors: Record<string, string> = {};
	for (const issue of result.success ? [] : result.error.issues) {
		errors[String(issue.path[0])] ??= issue.message;
	}
	return errors;
}

describe("accountDetailsSchema", () => {
	it("trims the name and requires one", () => {
		expect(accountDetailsSchema.parse({ fullName: "  Cara Lee " })).toEqual({
			fullName: "Cara Lee",
		});
		expect(accountDetailsSchema.safeParse({ fullName: "   " }).success).toBe(
			false,
		);
	});
});

describe("changePasswordSchema", () => {
	it("accepts a new, matching password", () => {
		expect(
			passwordErrors({
				currentPassword: "Old-passw0rd",
				newPassword: "N3w-password",
				confirmPassword: "N3w-password",
			}),
		).toEqual({});
	});

	it("requires the current password and the confirmation", () => {
		expect(
			passwordErrors({
				currentPassword: "",
				newPassword: "N3w-password",
				confirmPassword: "",
			}),
		).toMatchObject({
			currentPassword: "Enter your current password",
			confirmPassword: "Confirm your new password",
		});
	});

	it("applies the sign-up password rules to the new password", () => {
		expect(
			passwordErrors({
				currentPassword: "Old-passw0rd",
				newPassword: "short1",
				confirmPassword: "short1",
			}).newPassword,
		).toMatch(/at least 8 characters/);
	});

	it("rejects a confirmation that doesn't match", () => {
		expect(
			passwordErrors({
				currentPassword: "Old-passw0rd",
				newPassword: "N3w-password",
				confirmPassword: "N3w-passwork",
			}),
		).toEqual({ confirmPassword: "Passwords do not match" });
	});

	it("rejects reusing the current password", () => {
		expect(
			passwordErrors({
				currentPassword: "Old-passw0rd",
				newPassword: "Old-passw0rd",
				confirmPassword: "Old-passw0rd",
			}),
		).toEqual({
			newPassword: "New password must be different from the current one",
		});
	});
});
