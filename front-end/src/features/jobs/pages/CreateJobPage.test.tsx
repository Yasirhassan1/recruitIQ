import { screen, waitFor, within } from "@testing-library/react";
import { http } from "msw";
import { describe, expect, it } from "vitest";
import { jobEditPath, PATHS } from "../../../app/paths";
import { apiError, signInAs } from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { apiUrl, server } from "../../../test/server";
import { mockRecruiterJobsApi, VALID_DESCRIPTION } from "../test/jobFixtures";

type User = ReturnType<typeof renderRoute>["user"];

async function renderCreatePage() {
	signInAs("recruiter");
	const result = renderRoute(PATHS.newJob);
	await screen.findByRole("heading", { level: 1, name: "New job" });
	return result;
}

async function fillRequiredFields(user: User) {
	await user.type(
		screen.getByRole("textbox", { name: "Job title" }),
		"Frontend Engineer",
	);
	await user.type(
		screen.getByRole("textbox", { name: "Job description" }),
		VALID_DESCRIPTION,
	);
}

async function choose(user: User, field: string, option: string) {
	await user.click(screen.getByRole("combobox", { name: field }));
	await user.click(await screen.findByRole("option", { name: option }));
}

describe("CreateJobPage", () => {
	it("validates required fields without calling the API", async () => {
		const api = mockRecruiterJobsApi();
		const { user } = await renderCreatePage();

		await user.click(screen.getByRole("button", { name: "Publish job" }));

		expect(
			await screen.findByText("Title must be at least 3 characters"),
		).toBeInTheDocument();
		expect(
			screen.getByText("Description must be at least 30 characters"),
		).toBeInTheDocument();
		expect(api.requests).toEqual([]);
	});

	it("rejects an invalid experience value", async () => {
		mockRecruiterJobsApi();
		const { user } = await renderCreatePage();
		await fillRequiredFields(user);

		await user.type(
			screen.getByRole("textbox", { name: "Minimum experience (years)" }),
			"2.5",
		);
		await user.click(screen.getByRole("button", { name: "Save as draft" }));

		expect(
			await screen.findByText("Enter a whole number of years"),
		).toBeInTheDocument();
	});

	it("publishes a new job with every field and returns to the list", async () => {
		const api = mockRecruiterJobsApi();
		const { user, router } = await renderCreatePage();

		await fillRequiredFields(user);
		await choose(user, "Employment type", "Contract");
		await choose(user, "Workplace", "Remote");
		await choose(user, "Minimum education", "Bachelor's degree");
		await user.type(
			screen.getByRole("textbox", { name: "Location" }),
			"  Gilgit ",
		);
		await user.type(
			screen.getByRole("combobox", { name: "Required skills" }),
			"React,typescript{Enter}",
		);
		await user.type(
			screen.getByRole("textbox", { name: "Minimum experience (years)" }),
			"3",
		);
		await user.click(screen.getByRole("button", { name: "Publish job" }));

		expect(
			await screen.findByText('"Frontend Engineer" published'),
		).toBeInTheDocument();
		expect(router.state.location.pathname).toBe(PATHS.recruiterJobs);
		const [created] = api.jobs.values();
		expect(api.writes()).toEqual([
			"POST /api/v1/recruiter/jobs",
			`POST /api/v1/recruiter/jobs/${created.id}/publish`,
		]);
		expect(api.requests[0].body).toEqual({
			title: "Frontend Engineer",
			description: VALID_DESCRIPTION,
			location: "Gilgit",
			employment_type: "contract",
			workplace_type: "remote",
			required_skills: ["React", "typescript"],
			min_experience_years: 3,
			required_education: "bachelor",
		});
		expect(created.status).toBe("published");
		expect(
			await screen.findByRole("link", { name: "Frontend Engineer" }),
		).toBeInTheDocument();
	});

	it("saves a draft without publishing it", async () => {
		const api = mockRecruiterJobsApi();
		const { user, router } = await renderCreatePage();

		await fillRequiredFields(user);
		await user.click(screen.getByRole("button", { name: "Save as draft" }));

		expect(
			await screen.findByText('"Frontend Engineer" saved as a draft'),
		).toBeInTheDocument();
		expect(router.state.location.pathname).toBe(PATHS.recruiterJobs);
		expect(api.writes()).toEqual(["POST /api/v1/recruiter/jobs"]);
		expect(api.requests[0].body).toMatchObject({
			location: null,
			min_experience_years: null,
			required_education: null,
			required_skills: [],
			employment_type: "full_time",
			workplace_type: "on_site",
		});
	});

	it("shows server validation errors on their fields and stays on the page", async () => {
		server.use(
			http.post(apiUrl("/recruiter/jobs"), () =>
				apiError(422, "validation_error", "Invalid request", [
					{
						field: "body.title",
						message: "Title is already used by another job",
					},
				]),
			),
		);
		const { user, router } = await renderCreatePage();
		await fillRequiredFields(user);

		await user.click(screen.getByRole("button", { name: "Publish job" }));

		expect(
			await screen.findByText("Title is already used by another job"),
		).toBeInTheDocument();
		expect(screen.getByRole("textbox", { name: "Job title" })).toHaveAttribute(
			"aria-invalid",
			"true",
		);
		expect(screen.queryByRole("alert")).toBeNull();
		expect(router.state.location.pathname).toBe(PATHS.newJob);
		expect(screen.getByRole("button", { name: "Publish job" })).toBeEnabled();
	});

	it("shows other errors in an alert", async () => {
		server.use(
			http.post(apiUrl("/recruiter/jobs"), () =>
				apiError(500, "internal_error", "Something went wrong"),
			),
		);
		const { user } = await renderCreatePage();
		await fillRequiredFields(user);

		await user.click(screen.getByRole("button", { name: "Save as draft" }));

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Something went wrong",
		);
	});

	it("keeps the draft and opens it when publishing fails", async () => {
		const api = mockRecruiterJobsApi();
		server.use(
			http.post(apiUrl("/recruiter/jobs/:jobId/publish"), () =>
				apiError(503, "unavailable", "Service unavailable"),
			),
		);
		const { user, router, queryClient } = await renderCreatePage();
		await fillRequiredFields(user);

		await user.click(screen.getByRole("button", { name: "Publish job" }));

		expect(
			await screen.findByText(
				"Saved as a draft, but it could not be published. Service unavailable",
			),
		).toBeInTheDocument();
		const [draft] = api.jobs.values();
		await waitFor(() =>
			expect(router.state.location.pathname).toBe(jobEditPath(draft.id)),
		);
		expect(
			await screen.findByRole("heading", {
				level: 1,
				name: "Frontend Engineer",
			}),
		).toBeInTheDocument();
		expect(api.jobs.size).toBe(1);
		// The edit page shows the cached draft at once and refreshes it in the
		// background; finish that request here rather than in the next test.
		await waitFor(() => expect(queryClient.isFetching()).toBe(0));
	});

	it("disables the other buttons while saving", async () => {
		server.use(
			http.post(apiUrl("/recruiter/jobs"), () => new Promise<never>(() => {})),
		);
		const { user } = await renderCreatePage();
		await fillRequiredFields(user);

		await user.click(screen.getByRole("button", { name: "Publish job" }));

		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Save as draft" }),
			).toBeDisabled(),
		);
		expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute(
			"aria-disabled",
			"true",
		);
	});

	it("goes back to the list on cancel", async () => {
		mockRecruiterJobsApi();
		const { user, router } = await renderCreatePage();

		await user.click(screen.getByRole("link", { name: "Cancel" }));

		expect(router.state.location.pathname).toBe(PATHS.recruiterJobs);
		const header = await screen.findByRole("heading", {
			level: 1,
			name: "Jobs",
		});
		expect(
			within(header.parentElement as HTMLElement).getByText(/Create, publish/),
		).toBeInTheDocument();
	});
});
