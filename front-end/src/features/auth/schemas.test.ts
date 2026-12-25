import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "./schemas";

function firstIssue(result: {
	success: boolean;
	error?: { issues: { path: PropertyKey[]; message: string }[] };
}) {
	const issue = result.error?.issues[0];
	return issue ? { path: issue.path.join("."), message: issue.message } : null;
}

describe("loginSchema", () => {
	it("accepts and trims a valid email", () => {
		const result = loginSchema.parse({
			email: "  jane@example.com ",
			password: "x",
		});

		expect(result.email).toBe("jane@example.com");
	});

	it.each([
		[{ email: "", password: "x" }, "email", "Email is required"],
		[{ email: "nope", password: "x" }, "email", "Enter a valid email address"],
		[
			{ email: "jane@example.com", password: "" },
			"password",
			"Password is required",
		],
	])("rejects %o", (input, path, message) => {
		expect(firstIssue(loginSchema.safeParse(input))).toEqual({ path, message });
	});

	it("does not apply new-password rules when signing in", () => {
		expect(
			loginSchema.safeParse({ email: "jane@example.com", password: "short" })
				.success,
		).toBe(true);
	});
});

describe("registerSchema", () => {
	const valid = {
		fullName: "  Jane Doe ",
		email: "jane@example.com",
		role: "recruiter",
		password: "Str0ngPassw0rd",
		confirmPassword: "Str0ngPassw0rd",
	};

	it("accepts valid input and trims the name", () => {
		expect(registerSchema.parse(valid).fullName).toBe("Jane Doe");
	});

	it("accepts letters and digits from any script", () => {
		const result = registerSchema.safeParse({
			...valid,
			password: "pässwörd٣",
			confirmPassword: "pässwörd٣",
		});

		expect(result.success).toBe(true);
	});

	it.each([
		[{ fullName: "   " }, "fullName", "Full name is required"],
		[{ fullName: "x".repeat(121) }, "fullName", "Full name is too long"],
		[{ role: "admin" }, "role", "Choose an account type"],
		[
			{ password: "Sh0rt", confirmPassword: "Sh0rt" },
			"password",
			"Password must be at least 8 characters",
		],
		[
			{ password: "A1".repeat(65), confirmPassword: "A1".repeat(65) },
			"password",
			"Password must be at most 128 characters",
		],
		[
			{ password: "onlyletters", confirmPassword: "onlyletters" },
			"password",
			"Password must contain at least one number",
		],
		[
			{ password: "1234567890", confirmPassword: "1234567890" },
			"password",
			"Password must contain at least one letter",
		],
		[
			{ confirmPassword: "Different1" },
			"confirmPassword",
			"Passwords do not match",
		],
		[{ confirmPassword: "" }, "confirmPassword", "Confirm your password"],
	])("rejects %o", (overrides, path, message) => {
		const result = registerSchema.safeParse({ ...valid, ...overrides });

		expect(result.success).toBe(false);
		expect(result.error?.issues).toContainEqual(
			expect.objectContaining({ path: [path], message }),
		);
	});
});
