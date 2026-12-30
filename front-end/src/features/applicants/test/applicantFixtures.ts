import { HttpResponse, http } from "msw";
import { apiError } from "../../../test/authFixtures";
import { apiUrl, server } from "../../../test/server";
import {
	APPLICATION_STATUSES,
	type ApplicationStatus,
} from "../../applications/types";
import type { CandidateProfileDto } from "../../profile/api/candidateProfileApi";
import { downloadLink, makeResumeDto } from "../../resumes/test/resumeFixtures";
import type {
	ApplicantScreeningDto,
	ApplicationScoreDto,
} from "../../screening/api/screeningApi";
import type { ApplicantDto } from "../api/applicantsApi";
import type { ManualStage } from "../types";

/** Mirrors MANUAL_TRANSITIONS in app/models/application.py. */
const TRANSITIONS: Record<ApplicationStatus, ManualStage[]> = {
	new: ["shortlisted", "rejected"],
	ai_screened: ["shortlisted", "rejected"],
	shortlisted: ["hired", "rejected"],
	rejected: ["shortlisted"],
	hired: [],
};

const NOW = "2026-12-24T12:00:00Z";
let nextId = 1;

export function makeApplicantDto(
	overrides: Partial<Omit<ApplicantDto, "candidate" | "next_statuses">> & {
		fullName?: string;
		email?: string;
	} = {},
): ApplicantDto {
	const {
		fullName = "Cara Khan",
		email = "cara@example.com",
		...rest
	} = overrides;
	const id = `10000000-0000-4000-8000-${String(nextId++).padStart(12, "0")}`;
	const status = rest.status ?? "new";
	return {
		id,
		status,
		applied_at: "2026-12-10T09:00:00Z",
		updated_at: "2026-12-10T09:00:00Z",
		resume: makeResumeDto({
			file_name: `${fullName.toLowerCase().replaceAll(" ", "-")}.pdf`,
		}),
		match_score: 72,
		screening: "complete",
		...rest,
		candidate: { id: `c-${id}`, full_name: fullName, email },
		next_statuses: TRANSITIONS[status],
	};
}

export function makeScoreDto(
	overrides: Partial<ApplicationScoreDto> = {},
): ApplicationScoreDto {
	return {
		overall: 72,
		skills: 67,
		experience: 100,
		education: null,
		semantic: 40,
		weights: { skills: 0.5294, experience: 0.2941, semantic: 0.1765 },
		explanation: {
			matched_skills: ["React", "TypeScript"],
			missing_skills: ["GraphQL"],
			candidate_years: 3.5,
			required_years: 2,
			candidate_education: "bachelor",
			required_education: null,
			similarity: 0.34,
		},
		scored_at: "2026-12-10T09:01:00Z",
		...overrides,
	};
}

export const PROFILE_DTO = {
	skills: ["React", "TypeScript", "Docker"],
	experiences: [
		{
			title: "Frontend Engineer",
			organization: "Acme",
			start: "2023-06",
			end: null,
		},
	],
	education: [
		{
			level: "bachelor" as const,
			field: "Computer Science",
			institution: "Riverside University",
		},
	],
	highest_education: "bachelor" as const,
	total_experience_years: 3.5,
	parsed_at: "2026-12-10T09:00:30Z",
};

export const EMPTY_CANDIDATE_PROFILE_DTO: CandidateProfileDto = {
	headline: null,
	location: null,
	phone: null,
	linkedin_url: null,
	website_url: null,
	updated_at: null,
};

export const CANDIDATE_PROFILE_DTO: CandidateProfileDto = {
	headline: "Frontend engineer focused on accessible design systems",
	location: "Lahore, Pakistan",
	phone: "+92 300 1234567",
	linkedin_url: "https://www.linkedin.com/in/cara-lee/",
	website_url: "https://cara.dev",
	updated_at: "2026-12-09T10:00:00Z",
};

/**
 * What the screening endpoint returns for an applicant, by their state.
 * Screened applicants come with a filled-in profile; the rest have none.
 */
export function screeningFor(applicant: ApplicantDto): ApplicantScreeningDto {
	return {
		state: applicant.screening,
		score:
			applicant.match_score === null
				? null
				: makeScoreDto({ overall: applicant.match_score }),
		profile: applicant.screening === "complete" ? PROFILE_DTO : null,
		candidate_profile:
			applicant.screening === "complete"
				? CANDIDATE_PROFILE_DTO
				: EMPTY_CANDIDATE_PROFILE_DTO,
	};
}

function matchesSearch(applicant: ApplicantDto, search: string | null) {
	if (!search) return true;
	const text = search.toLowerCase();
	return (
		applicant.candidate.full_name.toLowerCase().includes(text) ||
		applicant.candidate.email.toLowerCase().includes(text)
	);
}

function sortApplicants(applicants: ApplicantDto[], sort: string) {
	const sorted = [...applicants];
	if (sort === "name") {
		return sorted.sort((a, b) =>
			a.candidate.full_name
				.toLowerCase()
				.localeCompare(b.candidate.full_name.toLowerCase()),
		);
	}
	if (sort === "-match_score") {
		// Unscored applicants last, as the API does.
		return sorted.sort((a, b) => (b.match_score ?? -1) - (a.match_score ?? -1));
	}
	sorted.sort((a, b) => a.applied_at.localeCompare(b.applied_at));
	return sort === "applied_at" ? sorted : sorted.reverse();
}

/**
 * An in-memory stand-in for the recruiter applicant endpoints of one job:
 * stage filter, name/email search, sorting, pagination, stage counts and the
 * allowed stage moves.
 */
export function mockApplicantsApi(jobId: string, initial: ApplicantDto[] = []) {
	const applicants = new Map(initial.map((a) => [a.id, a]));
	const listQueries: URLSearchParams[] = [];
	const countQueries: URLSearchParams[] = [];
	const moves: { id: string; body: unknown }[] = [];
	const resumeDownloads: string[] = [];
	const screeningRequests: string[] = [];
	// While held, stage changes wait until `release()` is called.
	const moveGate = { held: false, release: () => {} };
	const holdMoves = () => {
		moveGate.held = true;
	};
	const releaseMoves = () => {
		moveGate.held = false;
		moveGate.release();
	};

	server.use(
		http.get(apiUrl(`/recruiter/jobs/${jobId}/applications`), ({ request }) => {
			const query = new URL(request.url).searchParams;
			listQueries.push(query);
			const status = query.get("status");
			const page = Number(query.get("page") ?? 1);
			const pageSize = Number(query.get("page_size") ?? 20);
			const matching = sortApplicants(
				[...applicants.values()].filter(
					(a) =>
						(!status || a.status === status) &&
						matchesSearch(a, query.get("search")),
				),
				query.get("sort") ?? "-applied_at",
			);
			return HttpResponse.json({
				items: matching.slice((page - 1) * pageSize, page * pageSize),
				total: matching.length,
				page,
				page_size: pageSize,
			});
		}),
		http.get(
			apiUrl(`/recruiter/jobs/${jobId}/applications/stage-counts`),
			({ request }) => {
				const query = new URL(request.url).searchParams;
				countQueries.push(query);
				const matching = [...applicants.values()].filter((a) =>
					matchesSearch(a, query.get("search")),
				);
				const counts = Object.fromEntries(
					APPLICATION_STATUSES.map((stage) => [
						stage,
						matching.filter((a) => a.status === stage).length,
					]),
				);
				return HttpResponse.json({ ...counts, total: matching.length });
			},
		),
		http.get(
			apiUrl("/recruiter/applications/:applicationId/resume/download-url"),
			({ params }) => {
				const applicant = applicants.get(String(params.applicationId));
				if (!applicant?.resume) {
					return apiError(404, "not_found", "This applicant has no resume");
				}
				resumeDownloads.push(applicant.id);
				return HttpResponse.json(downloadLink(applicant.resume.file_name));
			},
		),
		http.get(
			apiUrl("/recruiter/applications/:applicationId/screening"),
			({ params }) => {
				const applicant = applicants.get(String(params.applicationId));
				if (!applicant) {
					return apiError(404, "not_found", "Application not found");
				}
				screeningRequests.push(applicant.id);
				return HttpResponse.json(screeningFor(applicant));
			},
		),
		http.patch(
			apiUrl("/recruiter/applications/:applicationId"),
			async ({ params, request }) => {
				const id = String(params.applicationId);
				const body = (await request.json()) as { status: ManualStage };
				moves.push({ id, body });
				if (moveGate.held) {
					await new Promise<void>((resolve) => {
						moveGate.release = resolve;
					});
				}
				const applicant = applicants.get(id);
				if (!applicant) {
					return apiError(404, "not_found", "Application not found");
				}
				if (!TRANSITIONS[applicant.status].includes(body.status)) {
					return apiError(
						409,
						"conflict",
						`A ${applicant.status} application cannot be moved to ${body.status}`,
					);
				}
				const updated: ApplicantDto = {
					...applicant,
					status: body.status,
					updated_at: NOW,
					next_statuses: TRANSITIONS[body.status],
				};
				applicants.set(id, updated);
				return HttpResponse.json(updated);
			},
		),
	);

	return {
		applicants,
		moves,
		resumeDownloads,
		screeningRequests,
		holdMoves,
		releaseMoves,
		lastListQuery: () => Object.fromEntries(listQueries.at(-1) ?? []),
		listQueries: () => listQueries.map((query) => Object.fromEntries(query)),
		lastCountsQuery: () => Object.fromEntries(countQueries.at(-1) ?? []),
	};
}
