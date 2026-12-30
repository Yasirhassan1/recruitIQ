import type { EducationLevel } from "../screening/types";

export const JOB_STATUSES = ["draft", "published", "closed"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const EMPLOYMENT_TYPES = [
	"full_time",
	"part_time",
	"contract",
	"internship",
	"temporary",
] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const WORKPLACE_TYPES = ["on_site", "remote", "hybrid"] as const;
export type WorkplaceType = (typeof WORKPLACE_TYPES)[number];

/** Must match app/schemas/job.py JobSort. A leading "-" means descending. */
export const JOB_SORTS = [
	"-created_at",
	"created_at",
	"-updated_at",
	"title",
	"-title",
] as const;
export type JobSort = (typeof JOB_SORTS)[number];

export type Job = {
	id: string;
	title: string;
	description: string;
	location: string | null;
	employmentType: EmploymentType;
	workplaceType: WorkplaceType;
	requiredSkills: string[];
	minExperienceYears: number | null;
	/** The lowest degree asked for; null when none is. */
	requiredEducation: EducationLevel | null;
	status: JobStatus;
	publishedAt: string | null;
	closedAt: string | null;
	createdAt: string;
	updatedAt: string;
};

/** What a recruiter submits when creating or editing a job. */
export type JobInput = Pick<
	Job,
	| "title"
	| "description"
	| "location"
	| "employmentType"
	| "workplaceType"
	| "requiredSkills"
	| "minExperienceYears"
	| "requiredEducation"
>;

export type JobListParams = {
	status?: JobStatus;
	search?: string;
	sort: JobSort;
	page: number;
	pageSize: number;
};

export type JobList = {
	items: Job[];
	total: number;
	page: number;
	pageSize: number;
};

/** A published job as candidates see it on the job board. */
export type PublishedJob = Omit<
	Job,
	"status" | "publishedAt" | "closedAt" | "createdAt" | "updatedAt"
> & { publishedAt: string };

/** Must match app/schemas/job.py PublishedJobSort. */
export const BOARD_SORTS = ["-published_at", "title"] as const;
export type BoardSort = (typeof BOARD_SORTS)[number];

export type JobBoardParams = {
	search?: string;
	employmentType?: EmploymentType;
	workplaceType?: WorkplaceType;
	sort: BoardSort;
	page: number;
	pageSize: number;
};
