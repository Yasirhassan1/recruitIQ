import { apiClient } from "../../../lib/api/client";
import type { Page } from "../../../lib/api/types";
import type { EducationLevel } from "../../screening/types";
import type {
	EmploymentType,
	Job,
	JobInput,
	JobList,
	JobListParams,
	JobStatus,
	WorkplaceType,
} from "../types";

const BASE_PATH = "/recruiter/jobs";

/** Job as the API sends it (snake_case). */
export type JobDto = {
	id: string;
	title: string;
	description: string;
	location: string | null;
	employment_type: EmploymentType;
	workplace_type: WorkplaceType;
	required_skills: string[];
	min_experience_years: number | null;
	required_education: EducationLevel | null;
	status: JobStatus;
	published_at: string | null;
	closed_at: string | null;
	created_at: string;
	updated_at: string;
};

export function toJob(dto: JobDto): Job {
	return {
		id: dto.id,
		title: dto.title,
		description: dto.description,
		location: dto.location,
		employmentType: dto.employment_type,
		workplaceType: dto.workplace_type,
		requiredSkills: dto.required_skills,
		minExperienceYears: dto.min_experience_years,
		requiredEducation: dto.required_education,
		status: dto.status,
		publishedAt: dto.published_at,
		closedAt: dto.closed_at,
		createdAt: dto.created_at,
		updatedAt: dto.updated_at,
	};
}

function toJobInputDto(input: JobInput) {
	return {
		title: input.title,
		description: input.description,
		location: input.location,
		employment_type: input.employmentType,
		workplace_type: input.workplaceType,
		required_skills: input.requiredSkills,
		min_experience_years: input.minExperienceYears,
		required_education: input.requiredEducation,
	};
}

function jobPath(jobId: string, action?: "publish" | "close"): string {
	const path = `${BASE_PATH}/${encodeURIComponent(jobId)}`;
	return action ? `${path}/${action}` : path;
}

export const recruiterJobsApi = {
	async list(params: JobListParams): Promise<JobList> {
		const { data } = await apiClient.get<Page<JobDto>>(BASE_PATH, {
			params: {
				status: params.status,
				search: params.search || undefined,
				sort: params.sort,
				page: params.page,
				page_size: params.pageSize,
			},
		});
		return {
			items: data.items.map(toJob),
			total: data.total,
			page: data.page,
			pageSize: data.page_size,
		};
	},

	async get(jobId: string): Promise<Job> {
		const { data } = await apiClient.get<JobDto>(jobPath(jobId));
		return toJob(data);
	},

	async create(input: JobInput): Promise<Job> {
		const { data } = await apiClient.post<JobDto>(
			BASE_PATH,
			toJobInputDto(input),
		);
		return toJob(data);
	},

	async replace(jobId: string, input: JobInput): Promise<Job> {
		const { data } = await apiClient.put<JobDto>(
			jobPath(jobId),
			toJobInputDto(input),
		);
		return toJob(data);
	},

	async publish(jobId: string): Promise<Job> {
		const { data } = await apiClient.post<JobDto>(jobPath(jobId, "publish"));
		return toJob(data);
	},

	async close(jobId: string): Promise<Job> {
		const { data } = await apiClient.post<JobDto>(jobPath(jobId, "close"));
		return toJob(data);
	},
};
