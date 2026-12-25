import { apiClient } from "../../../lib/api/client";
import type { DownloadLinkDto } from "../../../lib/api/downloadLink";
import type { Resume, ResumeFormat } from "../types";

const BASE_PATH = "/resumes";
// Uploads also wait for the server to store the file, so allow longer than usual.
const UPLOAD_TIMEOUT_MS = 60_000;

/** A resume as the API sends it (snake_case). */
export type ResumeDto = {
	id: string;
	file_name: string;
	file_format: ResumeFormat;
	size_bytes: number;
	uploaded_at: string;
};

export function toResume(dto: ResumeDto): Resume {
	return {
		id: dto.id,
		fileName: dto.file_name,
		fileFormat: dto.file_format,
		sizeBytes: dto.size_bytes,
		uploadedAt: dto.uploaded_at,
	};
}

function resumePath(resumeId: string): string {
	return `${BASE_PATH}/${encodeURIComponent(resumeId)}`;
}

export const resumesApi = {
	async listMine(): Promise<Resume[]> {
		const { data } = await apiClient.get<ResumeDto[]>(BASE_PATH);
		return data.map(toResume);
	},

	async upload(file: File): Promise<Resume> {
		const form = new FormData();
		form.append("file", file);
		const { data } = await apiClient.post<ResumeDto>(BASE_PATH, form, {
			timeout: UPLOAD_TIMEOUT_MS,
		});
		return toResume(data);
	},

	async getDownloadUrl(resumeId: string): Promise<string> {
		const { data } = await apiClient.get<DownloadLinkDto>(
			`${resumePath(resumeId)}/download-url`,
		);
		return data.url;
	},

	async remove(resumeId: string): Promise<void> {
		await apiClient.delete(resumePath(resumeId));
	},
};
