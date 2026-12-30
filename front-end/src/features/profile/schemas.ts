import { z } from "zod";
import type { CandidateProfileInput } from "./types";

// Mirrors app/schemas/candidate_profile.py so mistakes show before a round
// trip; the API stays the source of truth and also normalises the values.
const HEADLINE_MAX_LENGTH = 120;
const LOCATION_MAX_LENGTH = 120;
const URL_MAX_LENGTH = 300;
const PHONE_MIN_DIGITS = 7;
const PHONE_MAX_DIGITS = 15;
const PHONE_CHARACTERS = /^\+?[\d\s().-]+$/;
const LINKEDIN_HOST = "linkedin.com";

export const PHONE_MESSAGE =
	"Enter a phone number of 7 to 15 digits, optionally starting with +";
export const WEB_ADDRESS_MESSAGE = "Enter a valid web address";
export const LINKEDIN_MESSAGE = "Enter a linkedin.com address";

function isPhone(value: string): boolean {
	const digits = value.replace(/\D/g, "").length;
	return (
		PHONE_CHARACTERS.test(value) &&
		digits >= PHONE_MIN_DIGITS &&
		digits <= PHONE_MAX_DIGITS
	);
}

/** The address as a URL, reading "example.com" as https://example.com. */
function parseWebAddress(value: string): URL | null {
	if (/\s/.test(value)) return null;
	try {
		const url = new URL(value.includes("://") ? value : `https://${value}`);
		const isWeb = url.protocol === "http:" || url.protocol === "https:";
		return isWeb && url.hostname.includes(".") ? url : null;
	} catch {
		return null;
	}
}

function isLinkedIn(value: string): boolean {
	const host = parseWebAddress(value)?.hostname ?? "";
	return host === LINKEDIN_HOST || host.endsWith(`.${LINKEDIN_HOST}`);
}

const optionalText = (max: number, label: string) =>
	z.string().trim().max(max, `${label} must be at most ${max} characters`);

const optionalWebAddress = z
	.string()
	.trim()
	.max(
		URL_MAX_LENGTH,
		`Web address must be at most ${URL_MAX_LENGTH} characters`,
	)
	.refine(
		(value) => !value || parseWebAddress(value) !== null,
		WEB_ADDRESS_MESSAGE,
	);

export const candidateProfileSchema = z.object({
	headline: optionalText(HEADLINE_MAX_LENGTH, "Headline"),
	location: optionalText(LOCATION_MAX_LENGTH, "Location"),
	phone: z
		.string()
		.trim()
		.refine((value) => !value || isPhone(value), PHONE_MESSAGE),
	linkedinUrl: optionalWebAddress.refine(
		(value) => !value || isLinkedIn(value),
		LINKEDIN_MESSAGE,
	),
	websiteUrl: optionalWebAddress,
});

export type CandidateProfileFormValues = z.infer<typeof candidateProfileSchema>;

const blankToNull = (value: string): string | null => value || null;

export function toProfileInput(
	values: CandidateProfileFormValues,
): CandidateProfileInput {
	return {
		headline: blankToNull(values.headline),
		location: blankToNull(values.location),
		phone: blankToNull(values.phone),
		linkedinUrl: blankToNull(values.linkedinUrl),
		websiteUrl: blankToNull(values.websiteUrl),
	};
}

export function toProfileFormValues(
	profile: CandidateProfileInput,
): CandidateProfileFormValues {
	return {
		headline: profile.headline ?? "",
		location: profile.location ?? "",
		phone: profile.phone ?? "",
		linkedinUrl: profile.linkedinUrl ?? "",
		websiteUrl: profile.websiteUrl ?? "",
	};
}
