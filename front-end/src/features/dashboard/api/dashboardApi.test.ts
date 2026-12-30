import { describe, expect, it } from "vitest";
import { makeApplicationDto } from "../../applications/test/applicationFixtures";
import {
	makeCandidateDashboardDto,
	makeDashboardApplicantDto,
	makeRecruiterDashboardDto,
	mockDashboardApi,
	stageCounts,
} from "../test/dashboardFixtures";
import {
	dashboardApi,
	toCandidateDashboard,
	toRecruiterDashboard,
} from "./dashboardApi";

describe("toRecruiterDashboard", () => {
	it("maps counts as they are and applicants to camelCase, with their job", () => {
		const top = makeDashboardApplicantDto({
			fullName: "Zara Ali",
			email: "zara@example.com",
			status: "ai_screened",
			match_score: 94,
			job: { id: "job-1", title: "Frontend Engineer" },
		});
		const recent = makeDashboardApplicantDto({
			fullName: "Hana Noor",
			match_score: null,
			screening: "in_progress",
			resume: null,
		});
		const dto = makeRecruiterDashboardDto({
			jobs: { draft: 1, published: 2, closed: 0, total: 3 },
			pipeline: stageCounts({ ai_screened: 1, new: 1 }),
			top_matches: [top],
			recent_applicants: [recent],
		});

		const dashboard = toRecruiterDashboard(dto);

		expect(dashboard.jobs).toEqual({
			draft: 1,
			published: 2,
			closed: 0,
			total: 3,
		});
		expect(dashboard.pipeline.total).toBe(2);
		expect(dashboard.topMatches[0]).toMatchObject({
			id: top.id,
			status: "ai_screened",
			appliedAt: top.applied_at,
			candidate: { fullName: "Zara Ali", email: "zara@example.com" },
			matchScore: 94,
			screening: "complete",
			nextStatuses: ["shortlisted", "rejected"],
			job: { id: "job-1", title: "Frontend Engineer" },
		});
		expect(dashboard.recentApplicants[0]).toMatchObject({
			matchScore: null,
			screening: "in_progress",
			resume: null,
		});
	});
});

describe("toCandidateDashboard", () => {
	it("maps applications to camelCase and keeps counts and resumes", () => {
		const application = makeApplicationDto({ status: "shortlisted" });
		const dto = makeCandidateDashboardDto({
			applications: stageCounts({ shortlisted: 1 }),
			recent_applications: [application],
			resumes: { count: 1, limit: 5 },
		});

		const dashboard = toCandidateDashboard(dto);

		expect(dashboard.applications.shortlisted).toBe(1);
		expect(dashboard.resumes).toEqual({ count: 1, limit: 5 });
		expect(dashboard.recentApplications[0]).toMatchObject({
			id: application.id,
			status: "shortlisted",
			appliedAt: application.applied_at,
			job: { title: application.job.title, isOpen: true },
		});
	});
});

describe("dashboardApi", () => {
	it("fetches each role's dashboard", async () => {
		mockDashboardApi({
			recruiter: makeRecruiterDashboardDto({
				jobs: { draft: 0, published: 4, closed: 0, total: 4 },
			}),
			candidate: makeCandidateDashboardDto({
				resumes: { count: 3, limit: 5 },
			}),
		});

		expect((await dashboardApi.getRecruiterDashboard()).jobs.published).toBe(4);
		expect((await dashboardApi.getCandidateDashboard()).resumes.count).toBe(3);
	});
});
