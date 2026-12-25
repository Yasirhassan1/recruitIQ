import type { ApplicationStatus } from "../applications/types";
import type { Resume } from "../resumes/types";

export const APPLICANT_SORTS = ["-applied_at", "applied_at", "name"] as const;
export type ApplicantSort = (typeof APPLICANT_SORTS)[number];

/** Stages a recruiter can move an applicant to; the others are set by the system. */
export type ManualStage = Extract<
	ApplicationStatus,
	"shortlisted" | "rejected" | "hired"
>;

export type ApplicantCandidate = {
	id: string;
	fullName: string;
	email: string;
};

export type Applicant = {
	id: string;
	status: ApplicationStatus;
	appliedAt: string;
	updatedAt: string;
	candidate: ApplicantCandidate;
	/** Null only for applications made before resumes were required. */
	resume: Resume | null;
	/** Stages this applicant can be moved to from the current one. */
	nextStatuses: ManualStage[];
};

export type ApplicantList = {
	items: Applicant[];
	total: number;
	page: number;
	pageSize: number;
};

export type ApplicantListParams = {
	status?: ApplicationStatus;
	search: string;
	sort: ApplicantSort;
	page: number;
	pageSize: number;
};

export type StageCounts = Record<ApplicationStatus, number> & {
	total: number;
};
