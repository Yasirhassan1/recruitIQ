import { beforeEach, describe, expect, it } from "vitest";
import { tokenStorage } from "../../../lib/tokenStorage";
import { TEST_TOKEN } from "../../../test/authFixtures";
import { makePublishedJobDto, mockJobBoardApi } from "../test/jobFixtures";
import { jobBoardApi, toPublishedJob } from "./jobBoardApi";

beforeEach(() => {
	tokenStorage.set(TEST_TOKEN);
});

describe("toPublishedJob", () => {
	it("maps every API field to camelCase", () => {
		const dto = makePublishedJobDto({
			min_experience_years: null,
			required_education: "doctorate",
		});
		expect(toPublishedJob(dto)).toEqual({
			id: dto.id,
			title: dto.title,
			description: dto.description,
			location: dto.location,
			employmentType: dto.employment_type,
			workplaceType: dto.workplace_type,
			requiredSkills: dto.required_skills,
			minExperienceYears: null,
			requiredEducation: "doctorate",
			publishedAt: dto.published_at,
		});
	});
});

describe("jobBoardApi", () => {
	it("sends filters as API query params and maps the page", async () => {
		const api = mockJobBoardApi([
			makePublishedJobDto({
				title: "Data Analyst",
				employment_type: "contract",
			}),
			makePublishedJobDto({
				title: "Data Engineer",
				employment_type: "full_time",
			}),
		]);

		const result = await jobBoardApi.search({
			search: "data",
			employmentType: "contract",
			workplaceType: "hybrid",
			sort: "title",
			page: 1,
			pageSize: 10,
		});

		expect(api.lastQuery()).toEqual({
			search: "data",
			employment_type: "contract",
			workplace_type: "hybrid",
			sort: "title",
			page: "1",
			page_size: "10",
		});
		expect(result).toMatchObject({ total: 1, page: 1, pageSize: 10 });
		expect(result.items[0].title).toBe("Data Analyst");
	});

	it("leaves out an empty search and unset filters", async () => {
		const api = mockJobBoardApi();

		await jobBoardApi.search({
			search: "",
			sort: "-published_at",
			page: 1,
			pageSize: 10,
		});

		expect(Object.keys(api.lastQuery()).sort()).toEqual([
			"page",
			"page_size",
			"sort",
		]);
	});

	it("gets one job, and rejects an unknown id with a 404", async () => {
		const job = makePublishedJobDto();
		mockJobBoardApi([job]);

		expect((await jobBoardApi.get(job.id)).title).toBe(job.title);
		await expect(jobBoardApi.get("../a")).rejects.toMatchObject({
			response: { status: 404 },
		});
	});
});
