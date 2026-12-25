import type { UserRole } from "../features/auth/types";

export const PATHS = {
	home: "/",
	login: "/login",
	register: "/register",
	recruiterHome: "/recruiter",
	recruiterJobs: "/recruiter/jobs",
	newJob: "/recruiter/jobs/new",
	candidateHome: "/candidate",
	jobBoard: "/candidate/jobs",
	myApplications: "/candidate/applications",
	resumes: "/candidate/resumes",
} as const;

/** Route pattern for the edit page; build links with `jobEditPath`. */
export const JOB_EDIT_ROUTE = "/recruiter/jobs/:jobId/edit";

/** Route pattern for a job's applicants; build links with `jobApplicantsPath`. */
export const JOB_APPLICANTS_ROUTE = "/recruiter/jobs/:jobId/applicants";

/** Route pattern for a job's page on the candidate job board. */
export const JOB_DETAILS_ROUTE = "/candidate/jobs/:jobId";

export function jobDetailsPath(jobId: string): string {
	return `${PATHS.jobBoard}/${encodeURIComponent(jobId)}`;
}

export function jobEditPath(jobId: string): string {
	return `${PATHS.recruiterJobs}/${encodeURIComponent(jobId)}/edit`;
}

export function jobApplicantsPath(jobId: string): string {
	return `${PATHS.recruiterJobs}/${encodeURIComponent(jobId)}/applicants`;
}

const ROLE_HOME_PATHS: Record<UserRole, string> = {
	recruiter: PATHS.recruiterHome,
	candidate: PATHS.candidateHome,
};

export function getRoleHomePath(role: UserRole): string {
	return ROLE_HOME_PATHS[role];
}

/** Only same-origin, absolute app paths are allowed as redirect targets. */
export function isSafeRedirectPath(path: unknown): path is string {
	return (
		typeof path === "string" && path.startsWith("/") && !path.startsWith("//")
	);
}
