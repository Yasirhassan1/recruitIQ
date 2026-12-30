import { apiClient } from "../../../lib/api/client";
import type { CandidateProfile, CandidateProfileInput } from "../types";

/** A candidate profile as the API sends it (snake_case). */
export type CandidateProfileDto = {
	headline: string | null;
	location: string | null;
	phone: string | null;
	linkedin_url: string | null;
	website_url: string | null;
	updated_at: string | null;
};

export function toCandidateProfile(dto: CandidateProfileDto): CandidateProfile {
	return {
		headline: dto.headline,
		location: dto.location,
		phone: dto.phone,
		linkedinUrl: dto.linkedin_url,
		websiteUrl: dto.website_url,
		updatedAt: dto.updated_at,
	};
}

const PROFILE_PATH = "/candidate/profile";

export const candidateProfileApi = {
	async get(): Promise<CandidateProfile> {
		const { data } = await apiClient.get<CandidateProfileDto>(PROFILE_PATH);
		return toCandidateProfile(data);
	},

	/** Replaces the whole profile; empty fields are cleared. */
	async replace(input: CandidateProfileInput): Promise<CandidateProfile> {
		const { data } = await apiClient.put<CandidateProfileDto>(PROFILE_PATH, {
			headline: input.headline,
			location: input.location,
			phone: input.phone,
			linkedin_url: input.linkedinUrl,
			website_url: input.websiteUrl,
		});
		return toCandidateProfile(data);
	},
};
