import type { Applicant, StageCounts } from "../applicants/types";
import type { Application } from "../applications/types";

/** The recruiter's jobs per status. */
export type JobCounts = {
	draft: number;
	published: number;
	closed: number;
	total: number;
};

/** An applicant listed across jobs, so it names the job applied to. */
export type DashboardApplicant = Applicant & {
	job: { id: string; title: string };
};

export type RecruiterDashboard = {
	jobs: JobCounts;
	/** Applicants per stage, across all of the recruiter's jobs. */
	pipeline: StageCounts;
	/** Best AI matches still awaiting a decision, best first. */
	topMatches: DashboardApplicant[];
	recentApplicants: DashboardApplicant[];
};

export type CandidateDashboard = {
	applications: StageCounts;
	recentApplications: Application[];
	resumes: { count: number; limit: number };
};
