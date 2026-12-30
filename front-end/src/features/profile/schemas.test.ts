import { describe, expect, it } from "vitest";
import {
	type CandidateProfileFormValues,
	candidateProfileSchema,
	LINKEDIN_MESSAGE,
	PHONE_MESSAGE,
	toProfileFormValues,
	toProfileInput,
	WEB_ADDRESS_MESSAGE,
} from "./schemas";

const EMPTY: CandidateProfileFormValues = {
	headline: "",
	location: "",
	phone: "",
	linkedinUrl: "",
	websiteUrl: "",
};

function errorFor(field: keyof CandidateProfileFormValues, value: string) {
	const result = candidateProfileSchema.safeParse({ ...EMPTY, [field]: value });
	return result.success ? null : result.error.issues[0]?.message;
}

describe("candidateProfileSchema", () => {
	it("accepts an empty profile, since every field is optional", () => {
		expect(candidateProfileSchema.safeParse(EMPTY).success).toBe(true);
	});

	it("trims every field", () => {
		const result = candidateProfileSchema.parse({
			...EMPTY,
			headline: "  Frontend engineer  ",
			phone: " +92 300 1234567 ",
		});
		expect(result.headline).toBe("Frontend engineer");
		expect(result.phone).toBe("+92 300 1234567");
	});

	it.each([
		["headline", "x".repeat(121), "Headline must be at most 120 characters"],
		["location", "x".repeat(121), "Location must be at most 120 characters"],
	] as const)("limits the %s length", (field, value, message) => {
		expect(errorFor(field, value)).toBe(message);
		expect(errorFor(field, "x".repeat(120))).toBeNull();
	});

	it.each(["+92 300 1234567", "(051) 123-4567", "1234567", "123456789012345"])(
		"accepts the phone number %j",
		(phone) => {
			expect(errorFor("phone", phone)).toBeNull();
		},
	);

	it.each(["123456", "1234567890123456", "call me", "92+3001234567"])(
		"rejects the phone number %j",
		(phone) => {
			expect(errorFor("phone", phone)).toBe(PHONE_MESSAGE);
		},
	);

	it.each([
		"cara.dev",
		"https://cara.dev/work",
		"http://portfolio.example.org",
	])("accepts the website %j", (url) => {
		expect(errorFor("websiteUrl", url)).toBeNull();
	});

	it.each([
		"cara",
		"ftp://cara.dev",
		"javascript:alert(1)",
		"https://cara.dev/my page",
	])("rejects the website %j", (url) => {
		expect(errorFor("websiteUrl", url)).toBe(WEB_ADDRESS_MESSAGE);
	});

	it("limits a web address to 300 characters", () => {
		const long = `https://cara.dev/${"a".repeat(300)}`;
		expect(errorFor("websiteUrl", long)).toBe(
			"Web address must be at most 300 characters",
		);
	});

	it.each([
		"linkedin.com/in/cara",
		"https://www.linkedin.com/in/cara",
		"https://pk.linkedin.com/in/cara",
	])("accepts the LinkedIn address %j", (url) => {
		expect(errorFor("linkedinUrl", url)).toBeNull();
	});

	it.each([
		"https://cara.dev",
		"https://notlinkedin.com/in/cara",
		"https://linkedin.com.evil.io/in/cara",
	])("rejects %j as a LinkedIn address", (url) => {
		expect(errorFor("linkedinUrl", url)).toBe(LINKEDIN_MESSAGE);
	});
});

describe("toProfileInput and toProfileFormValues", () => {
	it("sends blank fields as null and shows null as blank", () => {
		const input = toProfileInput({ ...EMPTY, headline: "Engineer" });
		expect(input).toEqual({
			headline: "Engineer",
			location: null,
			phone: null,
			linkedinUrl: null,
			websiteUrl: null,
		});
		expect(toProfileFormValues(input)).toEqual({
			...EMPTY,
			headline: "Engineer",
		});
	});
});
