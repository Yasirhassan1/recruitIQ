import { HttpResponse, http } from "msw";
import { apiError } from "../../../test/authFixtures";
import { apiUrl, server } from "../../../test/server";
import {
	makeApplicantDto,
	screeningFor,
} from "../../applicants/test/applicantFixtures";
import type { StageCounts } from "../../applicants/types";
import type { ApplicationStatus } from "../../applications/types";
import { mockJobBoardApi } from "../../jobs/test/jobFixtures";
import { mockCandidateProfileApi } from "../../profile/test/profileFixtures";
import type {
	CandidateDashboardDto,
	DashboardApplicantDto,
	RecruiterDashboardDto,
} from "../api/dashboardApi";

export function stageCounts(
	counts: Partial<Record<ApplicationStatus, number>> = {},
): StageCounts {
	const full = {
		new: 0,
		ai_screened: 0,
		shortlisted: 0,
		rejected: 0,
		hired: 0,
		...counts,
	};
	return {
		...full,
		total: Object.values(full).reduce((sum, count) => sum + count, 0),
	};
}

export function makeDashboardApplicantDto(
	overrides: Parameters<typeof makeApplicantDto>[0] & {
		job?: DashboardApplicantDto["job"];
	} = {},
): DashboardApplicantDto {
	const { job, ...applicant } = overrides;
	return {
		...makeApplicantDto(applicant),
		job: job ?? {
			id: "20000000-0000-4000-8000-000000000001",
			title: "Frontend Engineer",
		},
	};
}

export function makeRecruiterDashboardDto(
	overrides: Partial<RecruiterDashboardDto> = {},
): RecruiterDashboardDto {
	return {
		jobs: { draft: 0, published: 0, closed: 0, total: 0 },
		pipeline: stageCounts(),
		top_matches: [],
		recent_applicants: [],
		...overrides,
	};
}

export function makeCandidateDashboardDto(
	overrides: Partial<CandidateDashboardDto> = {},
): CandidateDashboardDto {
	return {
		applications: stageCounts(),
		recent_applications: [],
		resumes: { count: 0, limit: 5 },
		...overrides,
	};
}

type Responses<T> = T | T[];

/**
 * Serves the dashboards. Given a list, each request gets the next response and
 * the last one repeats, so tests can show the data changing between polls.
 * `null` answers with a server error.
 */
export function mockDashboardApi({
	recruiter,
	candidate,
}: {
	recruiter?: Responses<RecruiterDashboardDto | null>;
	candidate?: Responses<CandidateDashboardDto | null>;
}) {
	const requests = { recruiter: 0, candidate: 0, screening: [] as string[] };

	function respond<T>(responses: Responses<T | null>, count: number) {
		const list = Array.isArray(responses) ? responses : [responses];
		const body = list[Math.min(count, list.length - 1)];
		return body === null || body === undefined
			? apiError(500, "internal_error", "Something went wrong")
			: HttpResponse.json(body);
	}

	const listed = (): DashboardApplicantDto[] => {
		const all = Array.isArray(recruiter) ? recruiter : [recruiter];
		return all.flatMap((dto) =>
			dto ? [...dto.top_matches, ...dto.recent_applicants] : [],
		);
	};

	server.use(
		http.get(apiUrl("/recruiter/dashboard"), () => {
			const response = respond(recruiter ?? null, requests.recruiter);
			requests.recruiter += 1;
			return response;
		}),
		http.get(apiUrl("/candidate/dashboard"), () => {
			const response = respond(candidate ?? null, requests.candidate);
			requests.candidate += 1;
			return response;
		}),
		http.get(
			apiUrl("/recruiter/applications/:applicationId/screening"),
			({ params }) => {
				const applicant = listed().findLast(
					(item) => item.id === params.applicationId,
				);
				if (!applicant) {
					return apiError(404, "not_found", "Application not found");
				}
				requests.screening.push(applicant.id);
				return HttpResponse.json(screeningFor(applicant));
			},
		),
	);
	return requests;
}

/**
 * Empty dashboards and job board, for tests that only pass through a
 * dashboard, such as signing in and landing on it.
 */
export function mockEmptyDashboards() {
	mockDashboardApi({
		recruiter: makeRecruiterDashboardDto(),
		candidate: makeCandidateDashboardDto(),
	});
	mockJobBoardApi([]);
	mockCandidateProfileApi();
}
