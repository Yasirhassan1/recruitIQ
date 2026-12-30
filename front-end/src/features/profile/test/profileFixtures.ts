import { HttpResponse, http } from "msw";
import { apiError } from "../../../test/authFixtures";
import { apiUrl, server } from "../../../test/server";
import type { CandidateProfileDto } from "../api/candidateProfileApi";

export const EMPTY_PROFILE_DTO: CandidateProfileDto = {
	headline: null,
	location: null,
	phone: null,
	linkedin_url: null,
	website_url: null,
	updated_at: null,
};

export const FILLED_PROFILE_DTO: CandidateProfileDto = {
	headline: "Frontend engineer",
	location: "Skardu, Pakistan",
	phone: "+92 300 1234567",
	linkedin_url: "https://www.linkedin.com/in/cara-lee",
	website_url: "https://cara.dev",
	updated_at: "2026-12-29T10:00:00Z",
};

type ProfileBody = Omit<CandidateProfileDto, "updated_at">;

const SAVED_AT = "2026-12-30T09:00:00Z";

/** Blank becomes null and a bare host gains https://, as the server does. */
function normalise(body: ProfileBody): CandidateProfileDto {
	const text = (value: string | null) => value?.trim() || null;
	const address = (value: string | null) => {
		const trimmed = text(value);
		if (!trimmed) return null;
		return trimmed.includes("://") ? trimmed : `https://${trimmed}`;
	};
	return {
		headline: text(body.headline),
		location: text(body.location),
		phone: text(body.phone),
		linkedin_url: address(body.linkedin_url),
		website_url: address(body.website_url),
		updated_at: SAVED_AT,
	};
}

/**
 * Serves the signed-in candidate's profile. A null profile fails to load;
 * `save` decides how PUT answers (by default it stores and returns the body).
 */
export function mockCandidateProfileApi({
	profile = EMPTY_PROFILE_DTO,
	save = "echo",
}: {
	profile?: CandidateProfileDto | null;
	save?: "echo" | (() => Response);
} = {}) {
	let current = profile;
	const requests = { gets: 0, saved: [] as ProfileBody[] };
	server.use(
		http.get(apiUrl("/candidate/profile"), () => {
			requests.gets += 1;
			return current
				? HttpResponse.json(current)
				: apiError(500, "internal_error", "Something went wrong");
		}),
		http.put(apiUrl("/candidate/profile"), async ({ request }) => {
			const body = (await request.json()) as ProfileBody;
			requests.saved.push(body);
			if (save !== "echo") return save();
			current = normalise(body);
			return HttpResponse.json(current);
		}),
	);
	return requests;
}
