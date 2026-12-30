import { beforeEach, describe, expect, it } from "vitest";
import { tokenStorage } from "../../../lib/tokenStorage";
import { TEST_TOKEN } from "../../../test/authFixtures";
import { toResume } from "../../resumes/api/resumesApi";
import { makeApplicantDto, mockApplicantsApi } from "../test/applicantFixtures";
import { applicantsApi, toApplicant } from "./applicantsApi";

const JOB_ID = "job/with slash";

beforeEach(() => {
	tokenStorage.set(TEST_TOKEN);
});

describe("toApplicant", () => {
	it("maps every API field to camelCase", () => {
		const dto = makeApplicantDto({
			status: "shortlisted",
			match_score: 64,
			screening: "complete",
		});
		expect(toApplicant(dto)).toEqual({
			id: dto.id,
			status: "shortlisted",
			appliedAt: dto.applied_at,
			updatedAt: dto.updated_at,
			candidate: {
				id: dto.candidate.id,
				fullName: dto.candidate.full_name,
				email: dto.candidate.email,
			},
			resume: dto.resume && toResume(dto.resume),
			nextStatuses: ["hired", "rejected"],
			matchScore: 64,
			screening: "complete",
		});
	});

	it("keeps an unscored applicant's score as null", () => {
		const applicant = toApplicant(
			makeApplicantDto({ match_score: null, screening: "in_progress" }),
		);
		expect(applicant).toMatchObject({
			matchScore: null,
			screening: "in_progress",
		});
	});

	it("keeps a missing resume as null", () => {
		expect(toApplicant(makeApplicantDto({ resume: null })).resume).toBeNull();
	});
});

describe("applicantsApi", () => {
	it("lists with every parameter in snake_case and leaves out an empty search", async () => {
		const api = mockApplicantsApi(encodeURIComponent(JOB_ID), [
			makeApplicantDto(),
		]);

		const list = await applicantsApi.list(JOB_ID, {
			status: "new",
			search: "",
			sort: "name",
			page: 1,
			pageSize: 10,
		});

		expect(api.lastListQuery()).toEqual({
			status: "new",
			sort: "name",
			page: "1",
			page_size: "10",
		});
		expect(list).toMatchObject({ total: 1, page: 1, pageSize: 10 });
		expect(list.items[0]?.candidate.fullName).toBe("Cara Khan");
	});

	it("fetches stage counts for a search", async () => {
		const api = mockApplicantsApi(encodeURIComponent(JOB_ID), [
			makeApplicantDto({ status: "hired" }),
		]);

		const counts = await applicantsApi.stageCounts(JOB_ID, "cara");

		expect(api.lastCountsQuery()).toEqual({ search: "cara" });
		expect(counts).toMatchObject({ hired: 1, new: 0, total: 1 });
	});

	it("moves an applicant with the target stage in the body", async () => {
		const applicant = makeApplicantDto();
		const api = mockApplicantsApi("job", [applicant]);

		const moved = await applicantsApi.move(applicant.id, "rejected");

		expect(api.moves).toEqual([
			{ id: applicant.id, body: { status: "rejected" } },
		]);
		expect(moved).toMatchObject({
			status: "rejected",
			nextStatuses: ["shortlisted"],
		});
	});

	it("rejects with the API error for a move that is not allowed", async () => {
		const applicant = makeApplicantDto({ status: "hired" });
		mockApplicantsApi("job", [applicant]);

		await expect(
			applicantsApi.move(applicant.id, "rejected"),
		).rejects.toMatchObject({ response: { status: 409 } });
	});
});
