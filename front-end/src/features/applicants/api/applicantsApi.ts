import { apiClient } from "../../../lib/api/client";
import type { DownloadLinkDto } from "../../../lib/api/downloadLink";
import type { Page } from "../../../lib/api/types";
import type { ApplicationStatus } from "../../applications/types";
import { type ResumeDto, toResume } from "../../resumes/api/resumesApi";
import type { ScreeningState } from "../../screening/types";
import type {
	Applicant,
	ApplicantList,
	ApplicantListParams,
	ManualStage,
	StageCounts,
} from "../types";

/** An applicant as the API sends it (snake_case). */
export type ApplicantDto = {
	id: string;
	status: ApplicationStatus;
	applied_at: string;
	updated_at: string;
	candidate: { id: string; full_name: string; email: string };
	resume: ResumeDto | null;
	next_statuses: ManualStage[];
	match_score: number | null;
	screening: ScreeningState;
};

export function toApplicant(dto: ApplicantDto): Applicant {
	return {
		id: dto.id,
		status: dto.status,
		appliedAt: dto.applied_at,
		updatedAt: dto.updated_at,
		candidate: {
			id: dto.candidate.id,
			fullName: dto.candidate.full_name,
			email: dto.candidate.email,
		},
		resume: dto.resume ? toResume(dto.resume) : null,
		nextStatuses: dto.next_statuses,
		matchScore: dto.match_score,
		screening: dto.screening,
	};
}

function jobApplicantsPath(jobId: string): string {
	return `/recruiter/jobs/${encodeURIComponent(jobId)}/applications`;
}

export const applicantsApi = {
	async list(
		jobId: string,
		params: ApplicantListParams,
	): Promise<ApplicantList> {
		const { data } = await apiClient.get<Page<ApplicantDto>>(
			jobApplicantsPath(jobId),
			{
				params: {
					status: params.status,
					search: params.search || undefined,
					sort: params.sort,
					page: params.page,
					page_size: params.pageSize,
				},
			},
		);
		return {
			items: data.items.map(toApplicant),
			total: data.total,
			page: data.page,
			pageSize: data.page_size,
		};
	},

	async stageCounts(jobId: string, search: string): Promise<StageCounts> {
		const { data } = await apiClient.get<StageCounts>(
			`${jobApplicantsPath(jobId)}/stage-counts`,
			{ params: { search: search || undefined } },
		);
		return data;
	},

	async getResumeDownloadUrl(applicantId: string): Promise<string> {
		const { data } = await apiClient.get<DownloadLinkDto>(
			`/recruiter/applications/${encodeURIComponent(applicantId)}/resume/download-url`,
		);
		return data.url;
	},

	async move(applicantId: string, status: ManualStage): Promise<Applicant> {
		const { data } = await apiClient.patch<ApplicantDto>(
			`/recruiter/applications/${encodeURIComponent(applicantId)}`,
			{ status },
		);
		return toApplicant(data);
	},
};
