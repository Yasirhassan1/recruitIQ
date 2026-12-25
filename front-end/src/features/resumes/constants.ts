/** Must match app/services/resume_service.py. */
export const MAX_RESUME_BYTES = 5 * 1024 * 1024;
export const MAX_RESUMES = 5;

/** For the file picker; the server checks the actual content. */
export const RESUME_ACCEPT = [
	".pdf",
	".docx",
	"application/pdf",
	"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
].join(",");

const ALLOWED_EXTENSIONS = [".pdf", ".docx"];

/** A quick check before uploading, so obvious mistakes fail without a round trip. */
export function validateResumeFile(file: File): string | null {
	const name = file.name.toLowerCase();
	if (!ALLOWED_EXTENSIONS.some((extension) => name.endsWith(extension))) {
		return "Upload a PDF or DOCX file";
	}
	if (file.size === 0) return "The file is empty";
	if (file.size > MAX_RESUME_BYTES) return "Resumes can be at most 5 MB";
	return null;
}
