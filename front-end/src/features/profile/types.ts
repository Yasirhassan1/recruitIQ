/** What a candidate tells recruiters about themselves. Every field is optional. */
export type CandidateProfile = {
	headline: string | null;
	location: string | null;
	phone: string | null;
	linkedinUrl: string | null;
	websiteUrl: string | null;
	/** Null until the candidate first saves their profile. */
	updatedAt: string | null;
};

export type CandidateProfileInput = Omit<CandidateProfile, "updatedAt">;

const CONTACT_FIELDS = [
	"headline",
	"location",
	"phone",
	"linkedinUrl",
	"websiteUrl",
] as const satisfies readonly (keyof CandidateProfileInput)[];

export function isProfileEmpty(profile: CandidateProfileInput): boolean {
	return CONTACT_FIELDS.every((field) => !profile[field]);
}
