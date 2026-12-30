import type { ApplicationStatus } from "../applications/types";
import type { Resume } from "../resumes/types";
import type { ScreeningState } from "../screening/types";

/** How the applicants page shows the pipeline. */
export const APPLICANT_VIEWS = ["list", "board"] as const;
export type ApplicantView = (typeof APPLICANT_VIEWS)[number];

/** Must match app/schemas/application.py ApplicantSort. */
export const APPLICANT_SORTS = [
	"-applied_at",
	"applied_at",
	"name",
	"-match_score",
] as const;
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
	/** Overall AI match, 0-100; null until scored. */
	matchScore: number | null;
	screening: ScreeningState;
};

/** What a recruiter can do with an applicant, in the list or on the board. */
export type ApplicantActions = {
	onMove: (applicant: Applicant, target: ManualStage) => void;
	/** The applicant being moved, if any; their actions are disabled meanwhile. */
	pendingApplicantId: string | null;
	onDownloadResume: (applicant: Applicant) => void;
	downloadingApplicantId: string | null;
	/** Opens the explanation of the applicant's AI match. */
	onViewMatch: (applicant: Applicant) => void;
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
