import { beforeEach, describe, expect, it } from "vitest";
import { tokenStorage } from "../../../lib/tokenStorage";
import { TEST_TOKEN } from "../../../test/authFixtures";
import { makeJobDto, mockRecruiterJobsApi } from "../test/jobFixtures";
import type { JobInput } from "../types";
import { recruiterJobsApi, toJob } from "./recruiterJobsApi";

const input: JobInput = {
	title: "Backend Engineer",
	description: "Design and build FastAPI services for the screening pipeline.",
	location: null,
	employmentType: "part_time",
	workplaceType: "remote",
	requiredSkills: ["Python", "FastAPI"],
	minExperienceYears: 0,
	requiredEducation: "bachelor",
};

beforeEach(() => {
	tokenStorage.set(TEST_TOKEN);
});

describe("toJob", () => {
	it("maps every API field to camelCase", () => {
		const dto = makeJobDto({
			status: "closed",
			required_education: "master",
			published_at: "2026-12-02T00:00:00Z",
			closed_at: "2026-12-03T00:00:00Z",
		});
		expect(toJob(dto)).toEqual({
			id: dto.id,
			title: dto.title,
			description: dto.description,
			location: dto.location,
			employmentType: dto.employment_type,
			workplaceType: dto.workplace_type,
			requiredSkills: dto.required_skills,
			minExperienceYears: dto.min_experience_years,
			requiredEducation: "master",
			status: "closed",
			publishedAt: "2026-12-02T00:00:00Z",
			closedAt: "2026-12-03T00:00:00Z",
			createdAt: dto.created_at,
			updatedAt: dto.updated_at,
		});
	});
});

describe("recruiterJobsApi", () => {
	it("lists with filters, sort and pagination sent as API query params", async () => {
		const api = mockRecruiterJobsApi([
			makeJobDto({ title: "Data Engineer", status: "published" }),
			makeJobDto({ title: "Data Analyst", status: "published" }),
			makeJobDto({ title: "Data Scientist", status: "draft" }),
		]);

		const result = await recruiterJobsApi.list({
			status: "published",
			search: "data",
			sort: "title",
			page: 2,
			pageSize: 1,
		});

		const query = new URL(api.requests[0].path, "http://x").searchParams;
		expect(Object.fromEntries(query)).toEqual({
			status: "published",
			search: "data",
			sort: "title",
			page: "2",
			page_size: "1",
		});
		expect(result).toMatchObject({ total: 2, page: 2, pageSize: 1 });
		expect(result.items.map((job) => job.title)).toEqual(["Data Engineer"]);
	});

	it("leaves out an empty search and an unset status", async () => {
		const api = mockRecruiterJobsApi();

		await recruiterJobsApi.list({
			search: "",
			sort: "-created_at",
			page: 1,
			pageSize: 20,
		});

		const query = new URL(api.requests[0].path, "http://x").searchParams;
		expect(query.has("search")).toBe(false);
		expect(query.has("status")).toBe(false);
	});

	it("creates a job from snake_case input and returns it as a draft", async () => {
		const api = mockRecruiterJobsApi();

		const job = await recruiterJobsApi.create(input);

		expect(api.requests[0].body).toEqual({
			title: "Backend Engineer",
			description: input.description,
			location: null,
			employment_type: "part_time",
			workplace_type: "remote",
			required_skills: ["Python", "FastAPI"],
			min_experience_years: 0,
			required_education: "bachelor",
		});
		expect(job).toMatchObject({ title: "Backend Engineer", status: "draft" });
	});

	it("gets, replaces, publishes and closes a job by id", async () => {
		const existing = makeJobDto();
		const api = mockRecruiterJobsApi([existing]);

		expect((await recruiterJobsApi.get(existing.id)).title).toBe(
			existing.title,
		);
		expect((await recruiterJobsApi.replace(existing.id, input)).title).toBe(
			"Backend Engineer",
		);
		expect((await recruiterJobsApi.publish(existing.id)).status).toBe(
			"published",
		);
		expect((await recruiterJobsApi.close(existing.id)).status).toBe("closed");
		expect(api.writes()).toEqual([
			`PUT /api/v1/recruiter/jobs/${existing.id}`,
			`POST /api/v1/recruiter/jobs/${existing.id}/publish`,
			`POST /api/v1/recruiter/jobs/${existing.id}/close`,
		]);
	});

	it("encodes the job id in the URL", async () => {
		const api = mockRecruiterJobsApi();

		await expect(recruiterJobsApi.get("a/b")).rejects.toMatchObject({
			response: { status: 404 },
		});
		expect(api.requests[0].path).toBe("/api/v1/recruiter/jobs/a%2Fb");
	});

	it("rejects with the API error for an invalid transition", async () => {
		const draft = makeJobDto({ status: "draft" });
		mockRecruiterJobsApi([draft]);

		await expect(recruiterJobsApi.close(draft.id)).rejects.toMatchObject({
			response: { status: 409 },
		});
	});
});
