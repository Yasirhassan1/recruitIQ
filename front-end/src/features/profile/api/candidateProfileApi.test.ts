import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { tokenStorage } from "../../../lib/tokenStorage";
import { TEST_TOKEN } from "../../../test/authFixtures";
import { apiUrl, server } from "../../../test/server";
import { FILLED_PROFILE_DTO } from "../test/profileFixtures";
import { candidateProfileApi, toCandidateProfile } from "./candidateProfileApi";

beforeEach(() => {
	tokenStorage.set(TEST_TOKEN);
});

const FILLED_PROFILE = {
	headline: "Frontend engineer",
	location: "Skardu, Pakistan",
	phone: "+92 300 1234567",
	linkedinUrl: "https://www.linkedin.com/in/cara-lee",
	websiteUrl: "https://cara.dev",
	updatedAt: "2026-12-29T10:00:00Z",
};

describe("toCandidateProfile", () => {
	it("maps every field to camelCase", () => {
		expect(toCandidateProfile(FILLED_PROFILE_DTO)).toEqual(FILLED_PROFILE);
	});
});

describe("candidateProfileApi", () => {
	it("gets the signed-in candidate's profile", async () => {
		server.use(
			http.get(apiUrl("/candidate/profile"), () =>
				HttpResponse.json(FILLED_PROFILE_DTO),
			),
		);

		expect(await candidateProfileApi.get()).toEqual(FILLED_PROFILE);
	});

	it("replaces the profile with every field, in snake_case", async () => {
		let sent: unknown;
		server.use(
			http.put(apiUrl("/candidate/profile"), async ({ request }) => {
				sent = await request.json();
				return HttpResponse.json(FILLED_PROFILE_DTO);
			}),
		);

		const saved = await candidateProfileApi.replace({
			headline: "Frontend engineer",
			location: null,
			phone: null,
			linkedinUrl: "linkedin.com/in/cara-lee",
			websiteUrl: null,
		});

		expect(sent).toEqual({
			headline: "Frontend engineer",
			location: null,
			phone: null,
			linkedin_url: "linkedin.com/in/cara-lee",
			website_url: null,
		});
		expect(saved).toEqual(FILLED_PROFILE);
	});
});
