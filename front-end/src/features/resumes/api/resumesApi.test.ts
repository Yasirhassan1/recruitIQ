import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../../lib/api/client";
import { tokenStorage } from "../../../lib/tokenStorage";
import { TEST_TOKEN } from "../../../test/authFixtures";
import {
	downloadLink,
	makeResumeDto,
	mockResumesApi,
} from "../test/resumeFixtures";
import { resumesApi, toResume } from "./resumesApi";

beforeEach(() => {
	tokenStorage.set(TEST_TOKEN);
});

describe("toResume", () => {
	it("maps every API field to camelCase", () => {
		const dto = makeResumeDto({ file_format: "docx" });
		expect(toResume(dto)).toEqual({
			id: dto.id,
			fileName: dto.file_name,
			fileFormat: "docx",
			sizeBytes: dto.size_bytes,
			uploadedAt: dto.uploaded_at,
		});
	});
});

describe("resumesApi", () => {
	it("lists the candidate's resumes", async () => {
		const resume = makeResumeDto({ file_name: "cv.pdf" });
		mockResumesApi([resume]);

		expect(await resumesApi.listMine()).toEqual([toResume(resume)]);
	});

	it("uploads the file as a multipart 'file' field, with a longer timeout", async () => {
		// Inspects what is handed to axios: multipart bodies can't pass through
		// MSW in jsdom (see mockResumesApi).
		const dto = makeResumeDto({ file_name: "cv.pdf" });
		const post = vi
			.spyOn(apiClient, "post")
			.mockResolvedValue({ data: dto, status: 201 });
		const file = new File(["%PDF-1.4"], "cv.pdf", { type: "application/pdf" });

		const resume = await resumesApi.upload(file);

		expect(post).toHaveBeenCalledTimes(1);
		const [url, body, config] = post.mock.calls[0] ?? [];
		expect(url).toBe("/resumes");
		expect(body).toBeInstanceOf(FormData);
		expect([...(body as FormData).keys()]).toEqual(["file"]);
		expect((body as FormData).get("file")).toBe(file);
		expect(config).toEqual({ timeout: 60_000 });
		expect(resume).toEqual(toResume(dto));
	});

	it("asks for a download link to one resume", async () => {
		const resume = makeResumeDto({ file_name: "cv.pdf" });
		const api = mockResumesApi([resume]);

		const url = await resumesApi.getDownloadUrl(resume.id);

		expect(url).toBe(downloadLink("cv.pdf").url);
		expect(api.downloads).toEqual([resume.id]);
	});

	it("deletes, and rejects with the API error when refused", async () => {
		const free = makeResumeDto();
		const attached = makeResumeDto();
		const api = mockResumesApi([free, attached], {
			attachedIds: [attached.id],
		});

		await resumesApi.remove(free.id);
		await expect(resumesApi.remove(attached.id)).rejects.toMatchObject({
			response: { status: 409 },
		});
		expect(api.deletes).toEqual([free.id, attached.id]);
		expect(api.resumes).toEqual([attached]);
	});
});
