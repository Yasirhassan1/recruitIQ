import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PATHS } from "../../../app/paths";
import { formatDate } from "../../../lib/format/formatDate";
import { startDownload } from "../../../lib/startDownload";
import { apiError, signInAs } from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { apiUrl, server } from "../../../test/server";
import type { ResumeDto } from "../api/resumesApi";
import { MAX_RESUME_BYTES, MAX_RESUMES } from "../constants";
import {
	downloadLink,
	makeResumeDto,
	mockResumesApi,
} from "../test/resumeFixtures";

vi.mock("../../../lib/startDownload", () => ({ startDownload: vi.fn() }));

const newer = makeResumeDto({
	file_name: "cv-2026.pdf",
	size_bytes: 48 * 1024,
	uploaded_at: "2026-12-20T09:00:00Z",
});
const older = makeResumeDto({
	file_name: "cv-old.docx",
	file_format: "docx",
	size_bytes: 1.5 * 1024 * 1024,
	uploaded_at: "2026-11-01T09:00:00Z",
});

function renderResumesPage() {
	signInAs("candidate");
	const result = renderRoute(PATHS.resumes);
	// Lets tests offer files the picker's `accept` filter would hide, as
	// "All files" in the operating system's dialog can.
	return { ...result, user: userEvent.setup({ applyAccept: false }) };
}

async function resumeNames() {
	const list = await screen.findByRole("list", { name: "Your resumes" });
	return within(list)
		.getAllByRole("listitem")
		.map((item) => item.querySelector(".MuiListItemText-primary")?.textContent);
}

function fileInput(): HTMLInputElement {
	return screen.getByTestId("resume-file-input");
}

function pdf(name = "new-cv.pdf", size = 2048): File {
	return new File([new Uint8Array(size)], name, { type: "application/pdf" });
}

type User = ReturnType<typeof renderResumesPage>["user"];

async function confirmIn(user: User, dialogName: string, button: string) {
	const dialog = await screen.findByRole("dialog", { name: dialogName });
	await user.click(within(dialog).getByRole("button", { name: button }));
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

describe("ResumesPage", () => {
	beforeEach(() => {
		vi.mocked(startDownload).mockClear();
	});

	it("lists the candidate's resumes, newest first, with their details", async () => {
		mockResumesApi([older, newer]);
		renderResumesPage();

		expect(await resumeNames()).toEqual(["cv-2026.pdf", "cv-old.docx"]);
		expect(
			screen.getByText(
				`PDF · 48 KB · Uploaded ${formatDate(newer.uploaded_at)}`,
			),
		).toBeInTheDocument();
		expect(
			screen.getByText(
				`Word · 1.5 MB · Uploaded ${formatDate(older.uploaded_at)}`,
			),
		).toBeInTheDocument();
	});

	it("is in the candidate navigation", async () => {
		mockResumesApi();
		const { user } = renderResumesPage();
		await screen.findByRole("heading", { level: 1, name: "Resumes" });

		await user.click(screen.getByRole("button", { name: "Open navigation" }));

		const nav = await screen.findByRole("navigation", {
			name: "Main navigation",
		});
		const link = within(nav).getByRole("link", { name: "Resumes" });
		expect(link).toHaveAttribute("href", PATHS.resumes);
		expect(link).toHaveAttribute("aria-current", "page");
	});

	it("shows a skeleton while loading", async () => {
		server.use(
			http.get(apiUrl("/resumes"), () => new Promise<never>(() => {})),
		);
		renderResumesPage();

		expect(await screen.findByLabelText("Loading resumes")).toHaveAttribute(
			"aria-busy",
			"true",
		);
		expect(
			screen.getByRole("button", { name: "Upload resume" }),
		).toBeDisabled();
	});

	it("explains the empty state", async () => {
		mockResumesApi();
		renderResumesPage();

		expect(
			await screen.findByRole("heading", { name: "No resumes yet" }),
		).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Upload resume" })).toBeEnabled();
	});

	it("uploads a resume and lists it", async () => {
		const api = mockResumesApi([older]);
		const { user } = renderResumesPage();
		await resumeNames();

		await user.upload(fileInput(), pdf("new-cv.pdf"));

		expect(
			await screen.findByText('"new-cv.pdf" uploaded'),
		).toBeInTheDocument();
		expect(api.uploads).toEqual([{ name: "new-cv.pdf", size: 2048 }]);
		await waitFor(async () =>
			expect(await resumeNames()).toEqual(["new-cv.pdf", "cv-old.docx"]),
		);
	});

	it("shows progress while uploading", async () => {
		const api = mockResumesApi();
		api.upload.hang = true;
		const { user } = renderResumesPage();
		await screen.findByRole("heading", { name: "No resumes yet" });

		await user.upload(fileInput(), pdf());

		expect(
			await screen.findByRole("button", { name: /Uploading/ }),
		).toBeDisabled();
	});

	it.each([
		["cv.png", 1000, "Upload a PDF or DOCX file"],
		["cv.pdf", MAX_RESUME_BYTES + 1, "Resumes can be at most 5 MB"],
		["cv.pdf", 0, "The file is empty"],
	])("rejects %s (%i bytes) without uploading", async (name, size, message) => {
		const api = mockResumesApi();
		const { user } = renderResumesPage();
		await screen.findByRole("heading", { name: "No resumes yet" });

		await user.upload(fileInput(), pdf(name, size));

		expect(await screen.findByText(message)).toBeInTheDocument();
		expect(api.uploads).toEqual([]);
	});

	it("shows why the server refused a file", async () => {
		const api = mockResumesApi();
		api.upload.failWith = {
			status: 422,
			code: "unprocessable",
			message: "We couldn't read any text from this file.",
		};
		const { user } = renderResumesPage();
		await screen.findByRole("heading", { name: "No resumes yet" });

		await user.upload(fileInput(), pdf());

		expect(
			await screen.findByText("We couldn't read any text from this file."),
		).toBeInTheDocument();
		expect(
			screen.getByRole("heading", { name: "No resumes yet" }),
		).toBeInTheDocument();
	});

	it("stops uploads at the limit and says why", async () => {
		const full: ResumeDto[] = Array.from({ length: MAX_RESUMES }, (_, index) =>
			makeResumeDto({ file_name: `cv-${index}.pdf` }),
		);
		mockResumesApi(full);
		renderResumesPage();

		expect(await resumeNames()).toHaveLength(MAX_RESUMES);
		expect(
			screen.getByRole("button", { name: "Upload resume" }),
		).toBeDisabled();
		expect(
			screen.getByText(/You have 5 resumes, the most you can keep/),
		).toBeInTheDocument();
	});

	it("downloads a resume under its own name", async () => {
		const api = mockResumesApi([newer]);
		const { user } = renderResumesPage();
		await resumeNames();

		await user.click(
			screen.getByRole("button", { name: "Download cv-2026.pdf" }),
		);

		await waitFor(() =>
			expect(startDownload).toHaveBeenCalledExactlyOnceWith(
				downloadLink("cv-2026.pdf").url,
			),
		);
		expect(api.downloads).toEqual([newer.id]);
	});

	it("reports a failed download", async () => {
		mockResumesApi([newer]);
		server.use(
			http.get(apiUrl("/resumes/:resumeId/download-url"), () =>
				apiError(503, "service_unavailable", "File storage is unavailable"),
			),
		);
		const { user } = renderResumesPage();
		await resumeNames();

		await user.click(
			screen.getByRole("button", { name: "Download cv-2026.pdf" }),
		);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"File storage is unavailable",
		);
		expect(startDownload).not.toHaveBeenCalled();
	});

	it("deletes a resume after confirmation", async () => {
		const api = mockResumesApi([newer, older]);
		const { user } = renderResumesPage();
		await resumeNames();

		await user.click(
			screen.getByRole("button", { name: "Delete cv-old.docx" }),
		);
		const dialog = await screen.findByRole("dialog", {
			name: "Delete this resume?",
		});
		await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(api.deletes).toEqual([]);

		await user.click(
			screen.getByRole("button", { name: "Delete cv-old.docx" }),
		);
		await confirmIn(user, "Delete this resume?", "Delete");

		expect(
			await screen.findByText('"cv-old.docx" deleted'),
		).toBeInTheDocument();
		expect(api.deletes).toEqual([older.id]);
		await waitFor(async () =>
			expect(await resumeNames()).toEqual(["cv-2026.pdf"]),
		);
	});

	it("explains why a resume sent with an application can't be deleted", async () => {
		mockResumesApi([newer], { attachedIds: [newer.id] });
		const { user } = renderResumesPage();
		await resumeNames();

		await user.click(
			screen.getByRole("button", { name: "Delete cv-2026.pdf" }),
		);
		await confirmIn(user, "Delete this resume?", "Delete");

		expect(
			await screen.findByText(
				"This resume was sent with an application, so it can't be deleted",
			),
		).toBeInTheDocument();
		expect(await resumeNames()).toEqual(["cv-2026.pdf"]);
	});

	it("offers a retry when the list fails to load", async () => {
		mockResumesApi([newer]);
		server.use(
			http.get(
				apiUrl("/resumes"),
				() => apiError(500, "internal_error", "Something went wrong"),
				{ once: true },
			),
		);
		const { user } = renderResumesPage();

		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent("Something went wrong");
		await user.click(within(alert).getByRole("button", { name: "Retry" }));

		expect(await resumeNames()).toEqual(["cv-2026.pdf"]);
	});
});
