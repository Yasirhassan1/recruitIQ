import { HttpResponse, http } from "msw";
import { apiError, TEST_TOKEN } from "../../../test/authFixtures";
import { apiUrl, server } from "../../../test/server";
import type { PublishedJobDto } from "../../jobs/api/jobBoardApi";
import type { ResumeDto } from "../../resumes/api/resumesApi";
import { makeResumeDto } from "../../resumes/test/resumeFixtures";
import type { ApplicationDto } from "../api/applicationsApi";

let nextId = 1;

export function makeApplicationDto(
	overrides: Partial<ApplicationDto> = {},
): ApplicationDto {
	const id = `10000000-0000-4000-8000-${String(nextId++).padStart(12, "0")}`;
	return {
		id,
		status: "new",
		applied_at: "2026-12-10T09:00:00Z",
		updated_at: "2026-12-10T09:00:00Z",
		job: {
			id: `20000000-0000-4000-8000-${String(nextId).padStart(12, "0")}`,
			title: "Frontend Engineer",
			location: "Skardu",
			employment_type: "full_time",
			workplace_type: "hybrid",
			is_open: true,
		},
		resume: makeResumeDto(),
		...overrides,
	};
}

const APPLIED_AT = "2026-12-24T12:00:00Z";

/**
 * An in-memory stand-in for /applications with the backend's rules: only
 * `openJobs` accept applications, once per job, with one of the candidate's
 * `resumes`; lists are newest first.
 */
export function mockApplicationsApi({
	applications = [],
	openJobs = [],
	resumes = [],
}: {
	applications?: ApplicationDto[];
	openJobs?: PublishedJobDto[];
	resumes?: ResumeDto[];
} = {}) {
	const stored = [...applications];
	const posted: unknown[] = [];

	server.use(
		http.all(apiUrl("/applications"), ({ request }) => {
			if (request.headers.get("Authorization") !== `Bearer ${TEST_TOKEN}`) {
				return apiError(
					401,
					"not_authenticated",
					"Could not validate credentials",
				);
			}
			return undefined;
		}),
		http.get(apiUrl("/applications"), ({ request }) => {
			const query = new URL(request.url).searchParams;
			const jobId = query.get("job_id");
			const page = Number(query.get("page") ?? 1);
			const pageSize = Number(query.get("page_size") ?? 20);
			const matching = stored
				.filter((application) => !jobId || application.job.id === jobId)
				.sort((a, b) => b.applied_at.localeCompare(a.applied_at));
			return HttpResponse.json({
				items: matching.slice((page - 1) * pageSize, page * pageSize),
				total: matching.length,
				page,
				page_size: pageSize,
			});
		}),
		http.post(apiUrl("/applications"), async ({ request }) => {
			const body = (await request.json()) as {
				job_id: string;
				resume_id: string;
			};
			posted.push(body);
			const job = openJobs.find((candidate) => candidate.id === body.job_id);
			if (!job) return apiError(404, "not_found", "Job not found");
			const resume = resumes.find((item) => item.id === body.resume_id);
			if (!resume) {
				return apiError(404, "resume_not_found", "Resume not found");
			}
			if (stored.some((application) => application.job.id === job.id)) {
				return apiError(
					409,
					"conflict",
					"You have already applied to this job",
				);
			}
			const application = makeApplicationDto({
				applied_at: APPLIED_AT,
				updated_at: APPLIED_AT,
				job: {
					id: job.id,
					title: job.title,
					location: job.location,
					employment_type: job.employment_type,
					workplace_type: job.workplace_type,
					is_open: true,
				},
				resume,
			});
			stored.push(application);
			return HttpResponse.json(application, { status: 201 });
		}),
	);

	return { stored, posted };
}
