import { AxiosError, AxiosHeaders } from "axios";
import { HttpResponse, http } from "msw";
import { vi } from "vitest";
import type { DownloadLinkDto } from "../../../lib/api/downloadLink";
import { apiError } from "../../../test/authFixtures";
import { apiUrl, server } from "../../../test/server";
import { type ResumeDto, resumesApi, toResume } from "../api/resumesApi";
import { MAX_RESUMES } from "../constants";

let nextId = 1;

export function makeResumeDto(overrides: Partial<ResumeDto> = {}): ResumeDto {
	const id = `30000000-0000-4000-8000-${String(nextId++).padStart(12, "0")}`;
	return {
		id,
		file_name: "cara-khan-resume.pdf",
		file_format: "pdf",
		size_bytes: 48 * 1024,
		uploaded_at: "2026-12-20T09:00:00Z",
		...overrides,
	};
}

const UPLOADED_AT = "2026-12-24T12:00:00Z";
const RESUME_NOT_FOUND = () =>
	apiError(404, "resume_not_found", "Resume not found");

type ApiFailure = { status: number; code: string; message: string };

/** An error shaped like the one axios rejects with for an API error response. */
export function axiosApiError({
	status,
	code,
	message,
}: ApiFailure): AxiosError {
	const config = { headers: new AxiosHeaders() };
	return new AxiosError("Request failed", "ERR_BAD_RESPONSE", config, null, {
		status,
		statusText: "",
		headers: {},
		config,
		data: { error: { code, message } },
	});
}

/**
 * An in-memory stand-in for /resumes with the backend's rules: newest first,
 * at most five, and resumes in `attachedIds` (sent with an application) can't
 * be deleted.
 *
 * Uploads replace `resumesApi.upload` instead of going through MSW: in jsdom,
 * multipart bodies sent through fetch fail inside the test environment
 * (Vitest's jsdom/undici bridge), never in browsers. The request itself is
 * covered by resumesApi.test.ts. Set `upload.failWith` or `upload.hang` to
 * simulate a refusal or a slow upload.
 */
/** The link the mocked API hands out for a file with this name. */
export function downloadLink(fileName: string): DownloadLinkDto {
	return {
		url: `https://storage.test/signed?download=${encodeURIComponent(fileName)}`,
		expires_in: 60,
	};
}

export function mockResumesApi(
	initial: ResumeDto[] = [],
	{ attachedIds = [] }: { attachedIds?: string[] } = {},
) {
	const resumes = [...initial];
	const uploads: { name: string; size: number }[] = [];
	const downloads: string[] = [];
	const deletes: string[] = [];
	const upload: { failWith: ApiFailure | null; hang: boolean } = {
		failWith: null,
		hang: false,
	};

	vi.spyOn(resumesApi, "upload").mockImplementation(async (file: File) => {
		uploads.push({ name: file.name, size: file.size });
		if (upload.hang) return new Promise<never>(() => {});
		if (upload.failWith) throw axiosApiError(upload.failWith);
		if (resumes.length >= MAX_RESUMES) {
			throw axiosApiError({
				status: 409,
				code: "conflict",
				message: "You can keep up to 5 resumes. Delete one to upload another.",
			});
		}
		const resume = makeResumeDto({
			file_name: file.name,
			file_format: file.name.endsWith(".docx") ? "docx" : "pdf",
			size_bytes: file.size,
			uploaded_at: UPLOADED_AT,
		});
		resumes.push(resume);
		return toResume(resume);
	});

	server.use(
		http.get(apiUrl("/resumes"), () =>
			HttpResponse.json(
				[...resumes].sort((a, b) => b.uploaded_at.localeCompare(a.uploaded_at)),
			),
		),
		http.get(apiUrl("/resumes/:resumeId/download-url"), ({ params }) => {
			const resume = resumes.find((item) => item.id === params.resumeId);
			if (!resume) return RESUME_NOT_FOUND();
			downloads.push(resume.id);
			return HttpResponse.json(downloadLink(resume.file_name));
		}),
		http.delete(apiUrl("/resumes/:resumeId"), ({ params }) => {
			const id = String(params.resumeId);
			deletes.push(id);
			const index = resumes.findIndex((item) => item.id === id);
			if (index === -1) return RESUME_NOT_FOUND();
			if (attachedIds.includes(id)) {
				return apiError(
					409,
					"conflict",
					"This resume was sent with an application, so it can't be deleted",
				);
			}
			resumes.splice(index, 1);
			return new HttpResponse(null, { status: 204 });
		}),
	);

	return { resumes, uploads, downloads, deletes, upload };
}
