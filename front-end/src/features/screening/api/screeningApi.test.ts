import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { tokenStorage } from "../../../lib/tokenStorage";
import { TEST_TOKEN } from "../../../test/authFixtures";
import { apiUrl, server } from "../../../test/server";
import {
	CANDIDATE_PROFILE_DTO,
	makeScoreDto,
	PROFILE_DTO,
} from "../../applicants/test/applicantFixtures";
import {
	screeningApi,
	toApplicationScore,
	toResumeProfile,
} from "./screeningApi";

beforeEach(() => {
	tokenStorage.set(TEST_TOKEN);
});

describe("toApplicationScore", () => {
	it("groups the parts and fills weights of left-out parts with null", () => {
		expect(toApplicationScore(makeScoreDto())).toEqual({
			overall: 72,
			parts: { skills: 67, experience: 100, education: null, semantic: 40 },
			weights: {
				skills: 0.5294,
				experience: 0.2941,
				education: null,
				semantic: 0.1765,
			},
			explanation: {
				matchedSkills: ["React", "TypeScript"],
				missingSkills: ["GraphQL"],
				candidateYears: 3.5,
				requiredYears: 2,
				candidateEducation: "bachelor",
				requiredEducation: null,
			},
			scoredAt: "2026-12-10T09:01:00Z",
		});
	});
});

describe("toResumeProfile", () => {
	it("maps every field to camelCase", () => {
		expect(toResumeProfile(PROFILE_DTO)).toEqual({
			skills: PROFILE_DTO.skills,
			experiences: PROFILE_DTO.experiences,
			education: PROFILE_DTO.education,
			highestEducation: "bachelor",
			totalExperienceYears: 3.5,
			parsedAt: PROFILE_DTO.parsed_at,
		});
	});
});

describe("screeningApi", () => {
	it("gets an applicant's screening by id, escaped", async () => {
		const paths: string[] = [];
		server.use(
			http.get(
				apiUrl("/recruiter/applications/:id/screening"),
				({ request }) => {
					paths.push(new URL(request.url).pathname);
					return HttpResponse.json({
						state: "complete",
						score: makeScoreDto(),
						profile: PROFILE_DTO,
						candidate_profile: CANDIDATE_PROFILE_DTO,
					});
				},
			),
		);

		const screening = await screeningApi.getApplicantScreening("a/b");

		expect(paths).toEqual(["/api/v1/recruiter/applications/a%2Fb/screening"]);
		expect(screening.state).toBe("complete");
		expect(screening.score?.overall).toBe(72);
		expect(screening.profile?.totalExperienceYears).toBe(3.5);
		expect(screening.candidateProfile).toEqual({
			headline: CANDIDATE_PROFILE_DTO.headline,
			location: CANDIDATE_PROFILE_DTO.location,
			phone: CANDIDATE_PROFILE_DTO.phone,
			linkedinUrl: CANDIDATE_PROFILE_DTO.linkedin_url,
			websiteUrl: CANDIDATE_PROFILE_DTO.website_url,
			updatedAt: CANDIDATE_PROFILE_DTO.updated_at,
		});
	});

	it("keeps a missing score and profile as null", async () => {
		server.use(
			http.get(apiUrl("/resumes/:id/profile"), () =>
				HttpResponse.json({ state: "in_progress", profile: null }),
			),
		);

		expect(await screeningApi.getResumeProfile("r1")).toEqual({
			state: "in_progress",
			profile: null,
		});
	});
});
