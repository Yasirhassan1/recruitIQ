import type { EmploymentType, WorkplaceType } from "../jobs/types";
import type { Resume } from "../resumes/types";

/** The ATS stages; must match app/models/application.py ApplicationStatus. */
export const APPLICATION_STATUSES = [
	"new",
	"ai_screened",
	"shortlisted",
	"rejected",
	"hired",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export type ApplicationJob = {
	id: string;
	title: string;
	location: string | null;
	employmentType: EmploymentType;
	workplaceType: WorkplaceType;
	/** False once the recruiter closes the job; it can no longer be viewed. */
	isOpen: boolean;
};

export type Application = {
	id: string;
	status: ApplicationStatus;
	appliedAt: string;
	updatedAt: string;
	job: ApplicationJob;
	/** Null only for applications made before resumes were required. */
	resume: Resume | null;
};

export type ApplicationList = {
	items: Application[];
	total: number;
	page: number;
	pageSize: number;
};

export type MyApplicationsParams = {
	jobId?: string;
	page: number;
	pageSize: number;
};
