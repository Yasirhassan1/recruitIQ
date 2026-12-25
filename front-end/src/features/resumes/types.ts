export const RESUME_FORMATS = ["pdf", "docx"] as const;
export type ResumeFormat = (typeof RESUME_FORMATS)[number];

export type Resume = {
	id: string;
	fileName: string;
	fileFormat: ResumeFormat;
	sizeBytes: number;
	uploadedAt: string;
};
