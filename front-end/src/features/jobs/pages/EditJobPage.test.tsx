import { screen, waitFor, within } from "@testing-library/react";
import { http } from "msw";
import { describe, expect, it } from "vitest";
import { jobApplicantsPath, jobEditPath, PATHS } from "../../../app/paths";
import { formatDate } from "../../../lib/format/formatDate";
import { apiError, signInAs } from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { apiUrl, server } from "../../../test/server";
import { makeJobDto, mockRecruiterJobsApi } from "../test/jobFixtures";

function renderEditPage(jobId: string) {
	signInAs("recruiter");
	return renderRoute(jobEditPath(jobId));
}

async function findTitleHeading(title: string) {
	return screen.findByRole("heading", { level: 1, name: title });
}

describe("EditJobPage", () => {
	it("shows a skeleton while the job loads", async () => {
		server.use(
			http.get(
				apiUrl("/recruiter/jobs/:jobId"),
				() => new Promise<never>(() => {}),
			),
		);
		renderEditPage("any-id");

		expect(await screen.findByLabelText("Loading job")).toHaveAttribute(
			"aria-busy",
			"true",
		);
	});

	it("loads the job into the form", async () => {
		const job = makeJobDto({
			title: "Backend Engineer",
			location: null,
			employment_type: "internship",
			workplace_type: "remote",
			required_skills: ["Python"],
			min_experience_years: null,
			required_education: "master",
		});
		mockRecruiterJobsApi([job]);
		renderEditPage(job.id);

		await findTitleHeading("Backend Engineer");
		expect(screen.getByRole("textbox", { name: "Job title" })).toHaveValue(
			"Backend Engineer",
		);
		expect(screen.getByRole("textbox", { name: "Location" })).toHaveValue("");
		expect(
			screen.getByRole("combobox", { name: "Employment type" }),
		).toHaveTextContent("Internship");
		expect(
			screen.getByRole("combobox", { name: "Workplace" }),
		).toHaveTextContent("Remote");
		expect(screen.getByRole("button", { name: "Python" })).toBeInTheDocument();
		expect(
			screen.getByRole("textbox", { name: "Minimum experience (years)" }),
		).toHaveValue("");
		expect(
			screen.getByRole("combobox", { name: "Minimum education" }),
		).toHaveTextContent("Master's degree");
		expect(
			screen.getByRole("textbox", { name: "Job description" }),
		).toHaveValue(job.description);
	});

	it("links to the job's applicants", async () => {
		const job = makeJobDto({ title: "Backend Engineer", status: "published" });
		mockRecruiterJobsApi([job]);
		renderEditPage(job.id);

		await findTitleHeading("Backend Engineer");
		expect(screen.getByRole("link", { name: "Applicants" })).toHaveAttribute(
			"href",
			jobApplicantsPath(job.id),
		);
	});

	it("saves changes, stays on the page and shows the new title", async () => {
		const job = makeJobDto({
			title: "Backend Engineer",
			required_skills: ["React", "TypeScript"],
		});
		const api = mockRecruiterJobsApi([job]);
		const { user, router } = renderEditPage(job.id);
		await findTitleHeading("Backend Engineer");

		const title = screen.getByRole("textbox", { name: "Job title" });
		await user.clear(title);
		await user.type(title, "Senior Backend Engineer");
		const reactChip = screen.getByRole("button", { name: "React" });
		await user.click(within(reactChip).getByTestId("CancelIcon"));
		await user.click(screen.getByRole("button", { name: "Save changes" }));

		expect(await screen.findByText("Changes saved")).toBeInTheDocument();
		expect(
			await findTitleHeading("Senior Backend Engineer"),
		).toBeInTheDocument();
		expect(router.state.location.pathname).toBe(jobEditPath(job.id));
		expect(api.writes()).toEqual([`PUT /api/v1/recruiter/jobs/${job.id}`]);
		const put = api.requests.find((request) => request.method === "PUT");
		expect(put?.body).toMatchObject({
			title: "Senior Backend Engineer",
			required_skills: ["TypeScript"],
		});
	});

	it("shows server field errors on save", async () => {
		const job = makeJobDto();
		mockRecruiterJobsApi([job]);
		server.use(
			http.put(apiUrl("/recruiter/jobs/:jobId"), () =>
				apiError(422, "validation_error", "Invalid request", [
					{ field: "body.min_experience_years", message: "Must be at most 50" },
				]),
			),
		);
		const { user } = renderEditPage(job.id);
		await findTitleHeading(job.title);

		await user.click(screen.getByRole("button", { name: "Save changes" }));

		expect(await screen.findByText("Must be at most 50")).toBeInTheDocument();
		expect(screen.queryByText("Changes saved")).toBeNull();
	});

	it("publishes a draft from the header", async () => {
		const job = makeJobDto({ status: "draft" });
		mockRecruiterJobsApi([job]);
		const { user } = renderEditPage(job.id);
		await findTitleHeading(job.title);
		expect(screen.queryByRole("button", { name: "Close job" })).toBeNull();

		await user.click(screen.getByRole("button", { name: "Publish" }));

		expect(
			await screen.findByText(`"${job.title}" published`),
		).toBeInTheDocument();
		const published = formatDate("2026-12-24T12:00:00Z");
		expect(
			await screen.findByText(new RegExp(`^Published ${published} ·`)),
		).toBeInTheDocument();
		expect(
			await screen.findByRole("button", { name: "Close job" }),
		).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
	});

	it("keeps unsaved edits when the status changes", async () => {
		const job = makeJobDto({ status: "draft" });
		mockRecruiterJobsApi([job]);
		const { user } = renderEditPage(job.id);
		await findTitleHeading(job.title);

		await user.type(
			screen.getByRole("textbox", { name: "Location" }),
			" North",
		);
		await user.click(screen.getByRole("button", { name: "Publish" }));
		await screen.findByText(`"${job.title}" published`);

		expect(screen.getByRole("textbox", { name: "Location" })).toHaveValue(
			"Skardu North",
		);
	});

	it("closes a published job after confirmation, then offers to reopen it", async () => {
		const job = makeJobDto({
			status: "published",
			published_at: "2026-12-02T00:00:00Z",
		});
		const api = mockRecruiterJobsApi([job]);
		const { user } = renderEditPage(job.id);
		await findTitleHeading(job.title);

		await user.click(screen.getByRole("button", { name: "Close job" }));
		const dialog = await screen.findByRole("dialog", {
			name: "Close this job?",
		});
		await user.click(within(dialog).getByRole("button", { name: "Close job" }));

		expect(
			await screen.findByText(`"${job.title}" closed`),
		).toBeInTheDocument();
		expect(
			await screen.findByRole("button", { name: "Reopen" }),
		).toBeInTheDocument();
		expect(api.jobs.get(job.id)?.status).toBe("closed");
	});

	it("explains when the job does not exist or belongs to someone else", async () => {
		mockRecruiterJobsApi([]);
		const { user, router } = renderEditPage("missing-id");

		expect(await findTitleHeading("Job not found")).toBeInTheDocument();
		await user.click(screen.getByRole("link", { name: "Back to jobs" }));
		expect(router.state.location.pathname).toBe(PATHS.recruiterJobs);
	});

	it("offers a retry for other load errors", async () => {
		const job = makeJobDto();
		mockRecruiterJobsApi([job]);
		let failed = false;
		server.use(
			http.get(apiUrl("/recruiter/jobs/:jobId"), () => {
				if (failed) return undefined;
				failed = true;
				return apiError(500, "internal_error", "Something went wrong");
			}),
		);
		const { user } = renderEditPage(job.id);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Something went wrong",
		);
		await user.click(screen.getByRole("button", { name: "Retry" }));

		expect(await findTitleHeading(job.title)).toBeInTheDocument();
		await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
	});
});
