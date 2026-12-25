import { describe, expect, it } from "vitest";
import { MAX_RESUME_BYTES, validateResumeFile } from "./constants";

function fileOf(name: string, size: number): File {
	return new File([new Uint8Array(size)], name);
}

describe("validateResumeFile", () => {
	it.each(["cv.pdf", "CV.PDF", "my.resume.docx"])("accepts %s", (name) => {
		expect(validateResumeFile(fileOf(name, 1000))).toBeNull();
	});

	it.each(["cv.doc", "cv.png", "cv", "cv.pdf.exe"])("rejects %s", (name) => {
		expect(validateResumeFile(fileOf(name, 1000))).toBe(
			"Upload a PDF or DOCX file",
		);
	});

	it("rejects empty files", () => {
		expect(validateResumeFile(fileOf("cv.pdf", 0))).toBe("The file is empty");
	});

	it("allows exactly the size limit and rejects one byte more", () => {
		expect(validateResumeFile(fileOf("cv.pdf", MAX_RESUME_BYTES))).toBeNull();
		expect(validateResumeFile(fileOf("cv.pdf", MAX_RESUME_BYTES + 1))).toBe(
			"Resumes can be at most 5 MB",
		);
	});
});
