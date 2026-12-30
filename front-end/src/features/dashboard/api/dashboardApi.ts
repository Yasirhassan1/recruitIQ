import { apiClient } from "../../../lib/api/client";
import {
	type ApplicantDto,
	toApplicant,
} from "../../applicants/api/applicantsApi";
import type { StageCounts } from "../../applicants/types";
import {
	type ApplicationDto,
	toApplication,
} from "../../applications/api/applicationsApi";
import type {
	CandidateDashboard,
	DashboardApplicant,
	JobCounts,
	RecruiterDashboard,
} from "../types";

export type DashboardApplicantDto = ApplicantDto & {
	job: { id: string; title: string };
};

export type RecruiterDashboardDto = {
	jobs: JobCounts;
	pipeline: StageCounts;
	top_matches: DashboardApplicantDto[];
	recent_applicants: DashboardApplicantDto[];
};

export type CandidateDashboardDto = {
	applications: StageCounts;
	recent_applications: ApplicationDto[];
	resumes: { count: number; limit: number };
};

function toDashboardApplicant(dto: DashboardApplicantDto): DashboardApplicant {
	return {
		...toApplicant(dto),
		job: { id: dto.job.id, title: dto.job.title },
	};
}

export function toRecruiterDashboard(
	dto: RecruiterDashboardDto,
): RecruiterDashboard {
	return {
		jobs: dto.jobs,
		pipeline: dto.pipeline,
		topMatches: dto.top_matches.map(toDashboardApplicant),
		recentApplicants: dto.recent_applicants.map(toDashboardApplicant),
	};
}

export function toCandidateDashboard(
	dto: CandidateDashboardDto,
): CandidateDashboard {
	return {
		applications: dto.applications,
		recentApplications: dto.recent_applications.map(toApplication),
		resumes: dto.resumes,
	};
}

export const dashboardApi = {
	async getRecruiterDashboard(): Promise<RecruiterDashboard> {
		const { data } = await apiClient.get<RecruiterDashboardDto>(
			"/recruiter/dashboard",
		);
		return toRecruiterDashboard(data);
	},

	async getCandidateDashboard(): Promise<CandidateDashboard> {
		const { data } = await apiClient.get<CandidateDashboardDto>(
			"/candidate/dashboard",
		);
		return toCandidateDashboard(data);
	},
};
