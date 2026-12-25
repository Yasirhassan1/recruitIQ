import { beforeEach, describe, expect, it } from "vitest";
import { tokenStorage } from "../../../lib/tokenStorage";
import { TEST_TOKEN } from "../../../test/authFixtures";
import { makePublishedJobDto } from "../../jobs/test/jobFixtures";
import { toResume } from "../../resumes/api/resumesApi";
import { makeResumeDto } from "../../resumes/test/resumeFixtures";
import {
	makeApplicationDto,
	mockApplicationsApi,
} from "../test/applicationFixtures";
import { applicationsApi, toApplication } from "./applicationsApi";

beforeEach(() => {
	tokenStorage.set(TEST_TOKEN);
});

describe("toApplication", () => {
	it("maps every API field to camelCase", () => {
		const dto = makeApplicationDto({ status: "shortlisted" });
		expect(toApplication(dto)).toEqual({
			id: dto.id,
			status: "shortlisted",
			appliedAt: dto.applied_at,
			updatedAt: dto.updated_at,
			job: {
				id: dto.job.id,
				title: dto.job.title,
				location: dto.job.location,
				employmentType: dto.job.employment_type,
				workplaceType: dto.job.workplace_type,
				isOpen: dto.job.is_open,
			},
			resume: dto.resume && toResume(dto.resume),
		});
	});

	it("keeps a missing resume as null", () => {
		expect(
			toApplication(makeApplicationDto({ resume: null })).resume,
		).toBeNull();
	});
});

describe("applicationsApi", () => {
	it("applies with the job and resume ids in the body", async () => {
		const job = makePublishedJobDto({ title: "Data Analyst" });
		const resume = makeResumeDto({ file_name: "cv.pdf" });
		const api = mockApplicationsApi({ openJobs: [job], resumes: [resume] });

		const application = await applicationsApi.apply(job.id, resume.id);

		expect(api.posted).toEqual([{ job_id: job.id, resume_id: resume.id }]);
		expect(application).toMatchObject({
			status: "new",
			job: { id: job.id, title: "Data Analyst", isOpen: true },
			resume: { id: resume.id, fileName: "cv.pdf" },
		});
	});

	it("rejects with the API error when applying twice", async () => {
		const job = makePublishedJobDto();
		const resume = makeResumeDto();
		mockApplicationsApi({ openJobs: [job], resumes: [resume] });
		await applicationsApi.apply(job.id, resume.id);

		await expect(
			applicationsApi.apply(job.id, resume.id),
		).rejects.toMatchObject({
			response: { status: 409 },
		});
	});

	it("lists, filtered by job and paged", async () => {
		const target = makeApplicationDto();
		mockApplicationsApi({ applications: [target, makeApplicationDto()] });

		const result = await applicationsApi.listMine({
			jobId: target.job.id,
			page: 1,
			pageSize: 5,
		});

		expect(result).toMatchObject({ total: 1, page: 1, pageSize: 5 });
		expect(result.items.map((item) => item.id)).toEqual([target.id]);
	});
});
