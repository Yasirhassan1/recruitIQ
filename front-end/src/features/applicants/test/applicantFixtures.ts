import { HttpResponse, http } from "msw";
import { apiError } from "../../../test/authFixtures";
import { apiUrl, server } from "../../../test/server";
import {
	APPLICATION_STATUSES,
	type ApplicationStatus,
} from "../../applications/types";
import { downloadLink, makeResumeDto } from "../../resumes/test/resumeFixtures";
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
		...rest,
		candidate: { id: `c-${id}`, full_name: fullName, email },
		next_statuses: TRANSITIONS[status],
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
		holdMoves,
		releaseMoves,
		lastListQuery: () => Object.fromEntries(listQueries.at(-1) ?? []),
		listQueries: () => listQueries.map((query) => Object.fromEntries(query)),
		lastCountsQuery: () => Object.fromEntries(countQueries.at(-1) ?? []),
	};
}
