import { HttpResponse, http } from "msw";
import { apiError, TEST_TOKEN } from "../../../test/authFixtures";
import { apiUrl, server } from "../../../test/server";
import type { PublishedJobDto } from "../api/jobBoardApi";
import type { JobDto } from "../api/recruiterJobsApi";
import type { JobStatus } from "../types";

export const VALID_DESCRIPTION =
	"Build and maintain the recruiter dashboard with React and TypeScript.";

let nextId = 1;

export function makeJobDto(overrides: Partial<JobDto> = {}): JobDto {
	const id = `00000000-0000-4000-8000-${String(nextId++).padStart(12, "0")}`;
	return {
		id,
		title: "Frontend Engineer",
		description: VALID_DESCRIPTION,
		location: "Skardu",
		employment_type: "full_time",
		workplace_type: "hybrid",
		required_skills: ["React", "TypeScript"],
		min_experience_years: 2,
		required_education: null,
		status: "draft",
		published_at: null,
		closed_at: null,
		created_at: "2026-12-01T10:00:00Z",
		updated_at: "2026-12-01T10:00:00Z",
		...overrides,
	};
}

type RecordedRequest = { method: string; path: string; body: unknown };

const NOW = "2026-12-24T12:00:00Z";
const JOB_NOT_FOUND = () => apiError(404, "not_found", "Job not found");

function isAuthorized(request: Request): boolean {
	return request.headers.get("Authorization") === `Bearer ${TEST_TOKEN}`;
}

function sortJobs(jobs: JobDto[], sort: string): JobDto[] {
	const descending = sort.startsWith("-");
	const key = (descending ? sort.slice(1) : sort) as
		| "created_at"
		| "updated_at"
		| "title";
	const sorted = [...jobs].sort((a, b) => a[key].localeCompare(b[key]));
	return descending ? sorted.reverse() : sorted;
}

/**
 * An in-memory stand-in for /recruiter/jobs that follows the backend's rules:
 * filtering, title search, sorting, pagination and the status transitions.
 */
export function mockRecruiterJobsApi(initialJobs: JobDto[] = []) {
	const jobs = new Map(initialJobs.map((job) => [job.id, job]));
	const requests: RecordedRequest[] = [];

	async function record(request: Request) {
		const url = new URL(request.url);
		const text = request.method === "GET" ? "" : await request.clone().text();
		requests.push({
			method: request.method,
			path: url.pathname + url.search,
			body: text ? JSON.parse(text) : undefined,
		});
	}

	function transition(
		jobId: string,
		from: readonly JobStatus[],
		to: JobStatus,
		action: string,
	) {
		const job = jobs.get(jobId);
		if (!job) return JOB_NOT_FOUND();
		if (!from.includes(job.status)) {
			return apiError(
				409,
				"conflict",
				`A ${job.status} job cannot be ${action}`,
			);
		}
		const updated: JobDto = {
			...job,
			status: to,
			published_at: to === "published" ? NOW : job.published_at,
			closed_at: to === "closed" ? NOW : null,
			updated_at: NOW,
		};
		jobs.set(jobId, updated);
		return HttpResponse.json(updated);
	}

	server.use(
		http.all(apiUrl("/recruiter/jobs*"), async ({ request }) => {
			await record(request);
			if (!isAuthorized(request)) {
				return apiError(
					401,
					"not_authenticated",
					"Could not validate credentials",
				);
			}
			return undefined;
		}),
		http.get(apiUrl("/recruiter/jobs"), ({ request }) => {
			const query = new URL(request.url).searchParams;
			const status = query.get("status");
			const search = query.get("search")?.toLowerCase();
			const page = Number(query.get("page") ?? 1);
			const pageSize = Number(query.get("page_size") ?? 20);
			const matching = sortJobs(
				[...jobs.values()].filter(
					(job) =>
						(!status || job.status === status) &&
						(!search || job.title.toLowerCase().includes(search)),
				),
				query.get("sort") ?? "-created_at",
			);
			return HttpResponse.json({
				items: matching.slice((page - 1) * pageSize, page * pageSize),
				total: matching.length,
				page,
				page_size: pageSize,
			});
		}),
		http.post(apiUrl("/recruiter/jobs"), async ({ request }) => {
			const input = (await request.json()) as Partial<JobDto>;
			const job = makeJobDto({
				...input,
				status: "draft",
				created_at: NOW,
				updated_at: NOW,
			});
			jobs.set(job.id, job);
			return HttpResponse.json(job, { status: 201 });
		}),
		http.get(apiUrl("/recruiter/jobs/:jobId"), ({ params }) => {
			const job = jobs.get(String(params.jobId));
			return job ? HttpResponse.json(job) : JOB_NOT_FOUND();
		}),
		http.put(apiUrl("/recruiter/jobs/:jobId"), async ({ params, request }) => {
			const job = jobs.get(String(params.jobId));
			if (!job) return JOB_NOT_FOUND();
			const input = (await request.json()) as Partial<JobDto>;
			const updated: JobDto = { ...job, ...input, updated_at: NOW };
			jobs.set(job.id, updated);
			return HttpResponse.json(updated);
		}),
		http.post(apiUrl("/recruiter/jobs/:jobId/publish"), ({ params }) =>
			transition(
				String(params.jobId),
				["draft", "closed"],
				"published",
				"published",
			),
		),
		http.post(apiUrl("/recruiter/jobs/:jobId/close"), ({ params }) =>
			transition(String(params.jobId), ["published"], "closed", "closed"),
		),
	);

	return {
		jobs,
		requests,
		/** Requests other than list reads, e.g. "POST /api/v1/recruiter/jobs/<id>/publish". */
		writes: () =>
			requests
				.filter((request) => request.method !== "GET")
				.map((request) => `${request.method} ${request.path}`),
	};
}

export function makePublishedJobDto(
	overrides: Partial<PublishedJobDto> = {},
): PublishedJobDto {
	const {
		status: _s,
		closed_at: _c,
		created_at: _cr,
		updated_at: _u,
		...job
	} = makeJobDto();
	return { ...job, published_at: "2026-12-01T10:00:00Z", ...overrides };
}

/** An in-memory stand-in for the candidate job board (/jobs), published jobs only. */
export function mockJobBoardApi(jobs: PublishedJobDto[] = []) {
	const requests: URL[] = [];

	server.use(
		http.get(apiUrl("/jobs"), ({ request }) => {
			const url = new URL(request.url);
			requests.push(url);
			if (!isAuthorized(request)) {
				return apiError(
					401,
					"not_authenticated",
					"Could not validate credentials",
				);
			}
			const query = url.searchParams;
			const search = query.get("search")?.toLowerCase();
			const type = query.get("employment_type");
			const workplace = query.get("workplace_type");
			const page = Number(query.get("page") ?? 1);
			const pageSize = Number(query.get("page_size") ?? 20);
			const matching = jobs
				.filter(
					(job) =>
						(!search ||
							job.title.toLowerCase().includes(search) ||
							job.description.toLowerCase().includes(search)) &&
						(!type || job.employment_type === type) &&
						(!workplace || job.workplace_type === workplace),
				)
				.sort((a, b) =>
					query.get("sort") === "title"
						? a.title.toLowerCase().localeCompare(b.title.toLowerCase())
						: b.published_at.localeCompare(a.published_at),
				);
			return HttpResponse.json({
				items: matching.slice((page - 1) * pageSize, page * pageSize),
				total: matching.length,
				page,
				page_size: pageSize,
			});
		}),
		http.get(apiUrl("/jobs/:jobId"), ({ params }) => {
			const job = jobs.find((candidate) => candidate.id === params.jobId);
			return job ? HttpResponse.json(job) : JOB_NOT_FOUND();
		}),
	);

	return {
		requests,
		/** Query params of the latest search, as a plain object. */
		lastQuery: () => Object.fromEntries(requests.at(-1)?.searchParams ?? []),
	};
}
