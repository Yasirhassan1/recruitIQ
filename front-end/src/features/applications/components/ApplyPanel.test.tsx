import { screen, waitFor, within } from "@testing-library/react";
import { http } from "msw";
import { describe, expect, it } from "vitest";
import { jobDetailsPath, PATHS } from "../../../app/paths";
import { formatDate } from "../../../lib/format/formatDate";
import { apiError, signInAs } from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { apiUrl, server } from "../../../test/server";
import type { PublishedJobDto } from "../../jobs/api/jobBoardApi";
import {
	makePublishedJobDto,
	mockJobBoardApi,
} from "../../jobs/test/jobFixtures";
import type { ResumeDto } from "../../resumes/api/resumesApi";
import {
	makeResumeDto,
	mockResumesApi,
} from "../../resumes/test/resumeFixtures";
import type { ApplicationDto } from "../api/applicationsApi";
import {
	makeApplicationDto,
	mockApplicationsApi,
} from "../test/applicationFixtures";

const job = makePublishedJobDto({ title: "Frontend Engineer" });
const newerResume = makeResumeDto({
	file_name: "cv-2026.pdf",
	uploaded_at: "2026-12-20T09:00:00Z",
});
const olderResume = makeResumeDto({
	file_name: "cv-old.docx",
	file_format: "docx",
	uploaded_at: "2026-11-01T09:00:00Z",
});

/** The candidate's applications and resumes, as the server holds them. */
function mockCandidateApis({
	openJobs = [job],
	applications = [],
	resumes = [newerResume, olderResume],
}: {
	openJobs?: PublishedJobDto[];
	applications?: ApplicationDto[];
	resumes?: ResumeDto[];
} = {}) {
	const resumesApi = mockResumesApi(resumes);
	const applicationsApi = mockApplicationsApi({
		openJobs,
		applications,
		resumes: resumesApi.resumes,
	});
	return { ...applicationsApi, resumesApi };
}

async function renderJobPage(target: PublishedJobDto = job) {
	signInAs("candidate");
	const result = renderRoute(jobDetailsPath(target.id));
	await screen.findByRole("heading", { level: 1, name: target.title });
	return result;
}

function applyRegion() {
	return within(screen.getByRole("complementary", { name: "Apply" }));
}

type User = Awaited<ReturnType<typeof renderJobPage>>["user"];

/**
 * Apply and confirm, then wait for the dialog to close. While a dialog is
 * open MUI hides the rest of the page from assistive technology, so role
 * queries for the page would not find it.
 */
async function applyAndConfirm(user: User) {
	await user.click(
		await applyRegion().findByRole("button", { name: "Apply now" }),
	);
	const dialog = await screen.findByRole("dialog");
	await user.click(
		within(dialog).getByRole("button", { name: "Submit application" }),
	);
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

describe("ApplyPanel on the job page", () => {
	it("applies with the newest resume unless another is chosen", async () => {
		mockJobBoardApi([job]);
		const api = mockCandidateApis();
		const { user } = await renderJobPage();

		await user.click(
			await applyRegion().findByRole("button", { name: "Apply now" }),
		);
		const dialog = await screen.findByRole("dialog");
		const group = within(dialog).getByRole("radiogroup");
		expect(
			within(group)
				.getAllByRole("radio")
				.map((radio) => radio.closest("label")?.textContent),
		).toEqual([
			expect.stringContaining("cv-2026.pdf"),
			expect.stringContaining("cv-old.docx"),
		]);
		expect(
			within(group).getByRole("radio", { name: /cv-2026\.pdf/ }),
		).toBeChecked();
		expect(
			within(dialog).getByText(/PDF · 48 KB · Uploaded/),
		).toBeInTheDocument();

		await user.click(
			within(group).getByRole("radio", { name: /cv-old\.docx/ }),
		);
		await user.click(
			within(dialog).getByRole("button", { name: "Submit application" }),
		);

		await screen.findByText("Application submitted");
		expect(api.posted).toEqual([{ job_id: job.id, resume_id: olderResume.id }]);
	});

	it("asks for a resume first when the candidate has none", async () => {
		mockJobBoardApi([job]);
		mockCandidateApis({ resumes: [] });
		const { user, router } = await renderJobPage();

		expect(
			await applyRegion().findByRole("heading", {
				name: "Upload a resume to apply",
			}),
		).toBeInTheDocument();
		expect(
			applyRegion().queryByRole("button", { name: "Apply now" }),
		).toBeNull();

		await user.click(
			applyRegion().getByRole("link", { name: "Upload a resume" }),
		);
		expect(router.state.location.pathname).toBe(PATHS.resumes);
	});

	it("asks again when the chosen resume was deleted meanwhile", async () => {
		mockJobBoardApi([job]);
		const api = mockCandidateApis({ resumes: [newerResume] });
		const { user } = await renderJobPage();
		await applyRegion().findByRole("button", { name: "Apply now" });
		// Deleted in another tab after this page loaded.
		api.resumesApi.resumes.length = 0;

		await applyAndConfirm(user);

		expect(await screen.findByText("Resume not found")).toBeInTheDocument();
		expect(
			await applyRegion().findByRole("heading", {
				name: "Upload a resume to apply",
			}),
		).toBeInTheDocument();
	});

	it("shows a retry if the resumes cannot be loaded", async () => {
		mockJobBoardApi([job]);
		mockCandidateApis();
		server.use(
			http.get(
				apiUrl("/resumes"),
				() => apiError(500, "internal_error", "Something went wrong"),
				{ once: true },
			),
		);
		const { user } = await renderJobPage();

		expect(await applyRegion().findByRole("alert")).toHaveTextContent(
			"Something went wrong",
		);
		await user.click(applyRegion().getByRole("button", { name: "Retry" }));

		expect(
			await applyRegion().findByRole("button", { name: "Apply now" }),
		).toBeInTheDocument();
	});

	it("applies after confirmation and shows the submitted application", async () => {
		mockJobBoardApi([job]);
		const api = mockCandidateApis();
		const { user } = await renderJobPage();

		await user.click(
			await applyRegion().findByRole("button", { name: "Apply now" }),
		);
		const dialog = await screen.findByRole("dialog", {
			name: "Apply for Frontend Engineer?",
		});
		await user.click(
			within(dialog).getByRole("button", { name: "Submit application" }),
		);
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

		expect(
			await screen.findByText("Application submitted"),
		).toBeInTheDocument();
		expect(
			await applyRegion().findByText(
				`You applied on ${formatDate("2026-12-24T12:00:00Z")}`,
			),
		).toBeInTheDocument();
		expect(applyRegion().getByText("Submitted")).toBeInTheDocument();
		expect(
			applyRegion().getByText("Your application has been received."),
		).toBeInTheDocument();
		expect(
			applyRegion().queryByRole("button", { name: "Apply now" }),
		).toBeNull();
		expect(api.posted).toEqual([{ job_id: job.id, resume_id: newerResume.id }]);
	});

	it("does nothing when the confirmation is cancelled", async () => {
		mockJobBoardApi([job]);
		const api = mockCandidateApis();
		const { user } = await renderJobPage();

		await user.click(
			await applyRegion().findByRole("button", { name: "Apply now" }),
		);
		const dialog = await screen.findByRole("dialog");
		await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(api.posted).toEqual([]);
		expect(
			applyRegion().getByRole("button", { name: "Apply now" }),
		).toBeInTheDocument();
	});

	it("shows an existing application instead of the apply button", async () => {
		mockJobBoardApi([job]);
		mockCandidateApis({
			applications: [
				makeApplicationDto({
					status: "ai_screened",
					applied_at: "2026-12-05T08:00:00Z",
					job: { ...makeApplicationDto().job, id: job.id },
				}),
			],
		});
		const { user, router } = await renderJobPage();

		expect(
			await applyRegion().findByText(
				`You applied on ${formatDate("2026-12-05T08:00:00Z")}`,
			),
		).toBeInTheDocument();
		// Internal stages are shown to candidates in plain terms.
		expect(applyRegion().getByText("In review")).toBeInTheDocument();
		expect(
			applyRegion().queryByRole("button", { name: "Apply now" }),
		).toBeNull();

		await user.click(
			applyRegion().getByRole("link", { name: "View my applications" }),
		);
		expect(router.state.location.pathname).toBe(PATHS.myApplications);
	});

	it("shows the existing application if one was made elsewhere meanwhile", async () => {
		mockJobBoardApi([job]);
		const api = mockCandidateApis();
		const { user } = await renderJobPage();
		await applyRegion().findByRole("button", { name: "Apply now" });
		// Applied in another tab after this page loaded.
		api.stored.push(
			makeApplicationDto({ job: { ...makeApplicationDto().job, id: job.id } }),
		);

		await applyAndConfirm(user);

		expect(
			await screen.findByText("You have already applied to this job"),
		).toBeInTheDocument();
		expect(
			await applyRegion().findByText(/You applied on/),
		).toBeInTheDocument();
	});

	it("explains when the job closed before the application was sent", async () => {
		const jobs = [job];
		mockJobBoardApi(jobs);
		mockCandidateApis({ openJobs: [] });
		const { user } = await renderJobPage();
		// The recruiter closes the job while the candidate reads it.
		jobs.length = 0;

		await applyAndConfirm(user);

		expect(
			await screen.findByText("This job is no longer accepting applications"),
		).toBeInTheDocument();
		expect(
			await screen.findByRole("heading", {
				level: 1,
				name: "This job is no longer available",
			}),
		).toBeInTheDocument();
	});

	it("reports other failures and lets the candidate try again", async () => {
		mockJobBoardApi([job]);
		mockCandidateApis();
		server.use(
			http.post(
				apiUrl("/applications"),
				() => apiError(503, "unavailable", "Service unavailable"),
				{ once: true },
			),
		);
		const { user } = await renderJobPage();

		await applyAndConfirm(user);

		expect(await screen.findByText("Service unavailable")).toBeInTheDocument();
		expect(
			applyRegion().getByRole("button", { name: "Apply now" }),
		).toBeInTheDocument();
	});

	it("shows a retry if the application status cannot be loaded", async () => {
		mockJobBoardApi([job]);
		mockCandidateApis();
		server.use(
			http.get(
				apiUrl("/applications"),
				() => apiError(500, "internal_error", "Something went wrong"),
				{ once: true },
			),
		);
		const { user } = await renderJobPage();

		expect(await applyRegion().findByRole("alert")).toHaveTextContent(
			"Something went wrong",
		);
		await user.click(applyRegion().getByRole("button", { name: "Retry" }));

		expect(
			await applyRegion().findByRole("button", { name: "Apply now" }),
		).toBeInTheDocument();
	});
});
