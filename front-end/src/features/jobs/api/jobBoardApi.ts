import { apiClient } from "../../../lib/api/client";
import type { Page } from "../../../lib/api/types";
import type { EducationLevel } from "../../screening/types";
import type {
	EmploymentType,
	JobBoardParams,
	PublishedJob,
	WorkplaceType,
} from "../types";

const BASE_PATH = "/jobs";

/** A published job as the API sends it (snake_case). */
export type PublishedJobDto = {
	id: string;
	title: string;
	description: string;
	location: string | null;
	employment_type: EmploymentType;
	workplace_type: WorkplaceType;
	required_skills: string[];
	min_experience_years: number | null;
	required_education: EducationLevel | null;
	published_at: string;
};

export type PublishedJobList = {
	items: PublishedJob[];
	total: number;
	page: number;
	pageSize: number;
};

export function toPublishedJob(dto: PublishedJobDto): PublishedJob {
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
		publishedAt: dto.published_at,
	};
}

export const jobBoardApi = {
	async search(params: JobBoardParams): Promise<PublishedJobList> {
		const { data } = await apiClient.get<Page<PublishedJobDto>>(BASE_PATH, {
			params: {
				search: params.search || undefined,
				employment_type: params.employmentType,
				workplace_type: params.workplaceType,
				sort: params.sort,
				page: params.page,
				page_size: params.pageSize,
			},
		});
		return {
			items: data.items.map(toPublishedJob),
			total: data.total,
			page: data.page,
			pageSize: data.page_size,
		};
	},

	async get(jobId: string): Promise<PublishedJob> {
		const { data } = await apiClient.get<PublishedJobDto>(
			`${BASE_PATH}/${encodeURIComponent(jobId)}`,
		);
		return toPublishedJob(data);
	},
};
