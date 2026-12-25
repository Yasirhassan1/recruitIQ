import { apiClient } from "../../../lib/api/client";
import type { Page } from "../../../lib/api/types";
import type { EmploymentType, WorkplaceType } from "../../jobs/types";
import { type ResumeDto, toResume } from "../../resumes/api/resumesApi";
import type {
	Application,
	ApplicationList,
	ApplicationStatus,
	MyApplicationsParams,
} from "../types";

const BASE_PATH = "/applications";

/** An application as the API sends it (snake_case). */
export type ApplicationDto = {
	id: string;
	status: ApplicationStatus;
	applied_at: string;
	updated_at: string;
	job: {
		id: string;
		title: string;
		location: string | null;
		employment_type: EmploymentType;
		workplace_type: WorkplaceType;
		is_open: boolean;
	};
	resume: ResumeDto | null;
};

export function toApplication(dto: ApplicationDto): Application {
	return {
		id: dto.id,
		status: dto.status,
		appliedAt: dto.applied_at,
		updatedAt: dto.updated_at,
		job: {
			id: dto.job.id,
			title: dto.job.title,
			location: dto.job.location,
			employmentType: dto.job.employment_type,
			workplaceType: dto.job.workplace_type,
			isOpen: dto.job.is_open,
		},
		resume: dto.resume ? toResume(dto.resume) : null,
	};
}

export const applicationsApi = {
	async apply(jobId: string, resumeId: string): Promise<Application> {
		const { data } = await apiClient.post<ApplicationDto>(BASE_PATH, {
			job_id: jobId,
			resume_id: resumeId,
		});
		return toApplication(data);
	},

	async listMine(params: MyApplicationsParams): Promise<ApplicationList> {
		const { data } = await apiClient.get<Page<ApplicationDto>>(BASE_PATH, {
			params: {
				job_id: params.jobId,
				page: params.page,
				page_size: params.pageSize,
			},
		});
		return {
			items: data.items.map(toApplication),
			total: data.total,
			page: data.page,
			pageSize: data.page_size,
		};
	},
};
