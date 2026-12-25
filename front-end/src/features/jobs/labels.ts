import type {
	BoardSort,
	EmploymentType,
	JobSort,
	JobStatus,
	WorkplaceType,
} from "./types";

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
	draft: "Draft",
	published: "Published",
	closed: "Closed",
};

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
	full_time: "Full-time",
	part_time: "Part-time",
	contract: "Contract",
	internship: "Internship",
	temporary: "Temporary",
};

export const WORKPLACE_TYPE_LABELS: Record<WorkplaceType, string> = {
	on_site: "On-site",
	remote: "Remote",
	hybrid: "Hybrid",
};

export const JOB_SORT_LABELS: Record<JobSort, string> = {
	"-created_at": "Newest first",
	created_at: "Oldest first",
	"-updated_at": "Recently updated",
	title: "Title A to Z",
	"-title": "Title Z to A",
};

export const BOARD_SORT_LABELS: Record<BoardSort, string> = {
	"-published_at": "Most recent",
	title: "Title A to Z",
};

/** Shown with a job; `null` means the recruiter set no requirement. */
export function experienceLabel(years: number | null): string | null {
	if (years === null) return null;
	if (years === 0) return "No experience required";
	return `${years}+ ${years === 1 ? "year" : "years"} experience`;
}
