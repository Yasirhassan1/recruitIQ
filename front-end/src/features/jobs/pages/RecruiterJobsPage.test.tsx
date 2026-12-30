import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { jobApplicantsPath, jobEditPath, PATHS } from "../../../app/paths";
import { apiError, signInAs } from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { apiUrl, server } from "../../../test/server";
import { mockApplicantsApi } from "../../applicants/test/applicantFixtures";
import { makeJobDto, mockRecruiterJobsApi } from "../test/jobFixtures";

const frontend = makeJobDto({
	title: "Frontend Engineer",
	status: "published",
	created_at: "2026-12-03T00:00:00Z",
});
const analyst = makeJobDto({
	title: "Data Analyst",
	status: "draft",
	location: null,
	workplace_type: "remote",
	created_at: "2026-12-02T00:00:00Z",
});
const designer = makeJobDto({
	title: "Product Designer",
	status: "closed",
	created_at: "2026-12-01T00:00:00Z",
});

function renderJobsPage(path: string = PATHS.recruiterJobs) {
	signInAs("recruiter");
	return renderRoute(path);
}

async function jobRows() {
	const table = await screen.findByRole("table", { name: "Jobs" });
	await waitFor(() => expect(table).toHaveAttribute("aria-busy", "false"));
	return within(table)
		.getAllByRole("row")
		.slice(1)
		.map((row) => within(row).getByRole("link").textContent);
}

function lastListQuery(api: ReturnType<typeof mockRecruiterJobsApi>) {
	const lists = api.requests.filter(
		(request) =>
			request.method === "GET" && request.path.includes("/recruiter/jobs?"),
	);
	return new URL(lists.at(-1)?.path ?? "", "http://x").searchParams;
}

describe("RecruiterJobsPage", () => {
	it("lists the recruiter's jobs, newest first, with status and details", async () => {
		mockRecruiterJobsApi([analyst, designer, frontend]);
		renderJobsPage();

		expect(await jobRows()).toEqual([
			"Frontend Engineer",
			"Data Analyst",
			"Product Designer",
		]);
		const row = screen
			.getByRole("link", { name: "Frontend Engineer" })
			.closest("tr");
		expect(row).not.toBeNull();
		const cells = within(row as HTMLElement);
		expect(cells.getByText("Published")).toBeInTheDocument();
		expect(cells.getByText("Hybrid · Skardu")).toBeInTheDocument();
		expect(cells.getByText("Full-time")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Data Analyst" })).toHaveAttribute(
			"href",
			jobEditPath(analyst.id),
		);
		expect(screen.getByText("1–3 of 3")).toBeInTheDocument();
	});

	it("keeps the table's hidden header label inside its scroll area", async () => {
		mockRecruiterJobsApi([frontend]);
		renderJobsPage();

		const table = await screen.findByRole("table", { name: "Jobs" });

		// The "Actions" label is absolutely positioned; without a positioned
		// scroll container it escapes and widens the page on phones.
		expect(table.parentElement).toHaveStyle({ position: "relative" });
	});

	it("shows skeleton rows while loading", async () => {
		server.use(
			http.get(apiUrl("/recruiter/jobs"), () => new Promise<never>(() => {})),
		);
		renderJobsPage();

		const table = await screen.findByRole("table", { name: "Jobs" });
		expect(table).toHaveAttribute("aria-busy", "true");
		expect(within(table).getAllByRole("row")).toHaveLength(6);
	});

	it("invites the recruiter to create a first job when there are none", async () => {
		mockRecruiterJobsApi([]);
		const { user, router } = renderJobsPage();

		expect(
			await screen.findByRole("heading", { name: "No jobs yet" }),
		).toBeInTheDocument();
		const buttons = screen.getAllByRole("link", { name: "New job" });
		expect(buttons).toHaveLength(2);

		await user.click(buttons[1]);
		expect(router.state.location.pathname).toBe(PATHS.newJob);
	});

	it("filters by status through the tabs and keeps the filter in the URL", async () => {
		const api = mockRecruiterJobsApi([analyst, designer, frontend]);
		const { user, router } = renderJobsPage();
		await jobRows();

		await user.click(screen.getByRole("tab", { name: "Draft" }));

		await waitFor(async () =>
			expect(await jobRows()).toEqual(["Data Analyst"]),
		);
		expect(router.state.location.search).toBe("?status=draft");
		expect(lastListQuery(api).get("status")).toBe("draft");

		await user.click(screen.getByRole("tab", { name: "All" }));
		await waitFor(async () => expect(await jobRows()).toHaveLength(3));
		expect(router.state.location.search).toBe("");
	});

	it("searches by title after the user stops typing", async () => {
		const api = mockRecruiterJobsApi([analyst, designer, frontend]);
		const { user, router } = renderJobsPage();
		await jobRows();

		await user.type(
			screen.getByRole("searchbox", { name: "Search by title" }),
			"  data",
		);

		await waitFor(async () =>
			expect(await jobRows()).toEqual(["Data Analyst"]),
		);
		expect(router.state.location.search).toBe("?q=data");
		// One request for the whole term, not one per keystroke.
		const searches = api.requests.filter((request) =>
			request.path.includes("search="),
		);
		expect(searches).toHaveLength(1);
		expect(lastListQuery(api).get("search")).toBe("data");
	});

	it("explains an empty result and clears the filters", async () => {
		const api = mockRecruiterJobsApi([analyst, designer, frontend]);
		const { user, router } = renderJobsPage(
			`${PATHS.recruiterJobs}?status=draft&q=zzz`,
		);

		expect(
			await screen.findByRole("heading", {
				name: "No jobs match your filters",
			}),
		).toBeInTheDocument();
		expect(
			screen.getByRole("searchbox", { name: "Search by title" }),
		).toHaveValue("zzz");

		const requestsBeforeClear = api.requests.length;
		await user.click(screen.getByRole("button", { name: "Clear filters" }));

		expect(await jobRows()).toHaveLength(3);
		expect(
			screen.getByRole("searchbox", { name: "Search by title" }),
		).toHaveValue("");
		// The search box is debounced: its old value must not be pushed back
		// (and fetched again) while the debounce catches up with the clear.
		await new Promise((resolve) => setTimeout(resolve, 400));
		expect(router.state.location.search).toBe("");
		const later = api.requests.slice(requestsBeforeClear);
		expect(later.filter((request) => request.path.includes("search="))).toEqual(
			[],
		);
	});

	it("sorts by the chosen order", async () => {
		const api = mockRecruiterJobsApi([analyst, designer, frontend]);
		const { user, router } = renderJobsPage();
		await jobRows();

		await user.click(screen.getByRole("combobox", { name: "Sort" }));
		await user.click(
			await screen.findByRole("option", { name: "Title A to Z" }),
		);

		await waitFor(async () =>
			expect(await jobRows()).toEqual([
				"Data Analyst",
				"Frontend Engineer",
				"Product Designer",
			]),
		);
		expect(router.state.location.search).toBe("?sort=title");
		expect(lastListQuery(api).get("sort")).toBe("title");
	});

	it("pages through results and changes the page size", async () => {
		const many = Array.from({ length: 12 }, (_, index) =>
			makeJobDto({
				title: `Role ${String(index + 1).padStart(2, "0")}`,
				created_at: `2026-11-${String(index + 1).padStart(2, "0")}T00:00:00Z`,
			}),
		);
		const api = mockRecruiterJobsApi(many);
		const { user, router } = renderJobsPage(`${PATHS.recruiterJobs}?size=10`);

		expect(await jobRows()).toHaveLength(10);
		expect(screen.getByText("1–10 of 12")).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Go to next page" }));
		await waitFor(async () =>
			expect(await jobRows()).toEqual(["Role 02", "Role 01"]),
		);
		expect(router.state.location.search).toBe("?size=10&page=2");

		await user.click(screen.getByRole("combobox", { name: /rows per page/i }));
		await user.click(await screen.findByRole("option", { name: "20" }));
		await waitFor(async () => expect(await jobRows()).toHaveLength(12));
		// A new page size starts again from page 1.
		expect(router.state.location.search).toBe("");
		expect(lastListQuery(api).get("page_size")).toBe("20");
	});

	it("falls back to defaults for invalid URL parameters", async () => {
		const api = mockRecruiterJobsApi([frontend]);
		renderJobsPage(
			`${PATHS.recruiterJobs}?status=bogus&sort=hack&page=-3&size=999`,
		);
		await jobRows();

		expect(Object.fromEntries(lastListQuery(api))).toEqual({
			sort: "-created_at",
			page: "1",
			page_size: "20",
		});
		expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute(
			"aria-selected",
			"true",
		);
	});

	it("shows an error with a retry when the list fails to load", async () => {
		let attempts = 0;
		server.use(
			http.get(apiUrl("/recruiter/jobs"), () => {
				attempts += 1;
				return attempts === 1
					? apiError(500, "internal_error", "Something went wrong")
					: HttpResponse.json({
							items: [frontend],
							total: 1,
							page: 1,
							page_size: 20,
						});
			}),
		);
		const { user } = renderJobsPage();

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Something went wrong",
		);

		await user.click(screen.getByRole("button", { name: "Retry" }));
		expect(await jobRows()).toEqual(["Frontend Engineer"]);
	});

	it("opens a job's applicants from the row menu", async () => {
		mockRecruiterJobsApi([analyst]);
		mockApplicantsApi(analyst.id);
		const { user, router } = renderJobsPage();
		await jobRows();

		await user.click(
			screen.getByRole("button", { name: "Actions for Data Analyst" }),
		);
		await user.click(
			await screen.findByRole("menuitem", { name: "View applicants" }),
		);

		await waitFor(() =>
			expect(router.state.location.pathname).toBe(
				jobApplicantsPath(analyst.id),
			),
		);
		expect(
			await screen.findByRole("heading", { name: "No applicants yet" }),
		).toBeInTheDocument();
	});

	it("publishes a draft from the row menu and confirms it", async () => {
		const api = mockRecruiterJobsApi([analyst]);
		const { user } = renderJobsPage();
		await jobRows();

		await user.click(
			screen.getByRole("button", { name: "Actions for Data Analyst" }),
		);
		const menu = await screen.findByRole("menu");
		expect(within(menu).queryByRole("menuitem", { name: "Close" })).toBeNull();
		await user.click(within(menu).getByRole("menuitem", { name: "Publish" }));

		expect(
			await screen.findByText('"Data Analyst" published'),
		).toBeInTheDocument();
		expect(api.writes()).toEqual([
			`POST /api/v1/recruiter/jobs/${analyst.id}/publish`,
		]);
		const row = screen
			.getByRole("link", { name: "Data Analyst" })
			.closest("tr");
		expect(
			await within(row as HTMLElement).findByText("Published"),
		).toBeInTheDocument();
	});

	it("reopens a closed job from the row menu", async () => {
		const api = mockRecruiterJobsApi([designer]);
		const { user } = renderJobsPage();
		await jobRows();

		await user.click(
			screen.getByRole("button", { name: "Actions for Product Designer" }),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Reopen" }));

		expect(
			await screen.findByText('"Product Designer" reopened'),
		).toBeInTheDocument();
		expect(api.jobs.get(designer.id)?.status).toBe("published");
	});

	it("asks before closing a job, and does nothing if cancelled", async () => {
		const api = mockRecruiterJobsApi([frontend]);
		const { user } = renderJobsPage();
		await jobRows();

		await user.click(
			screen.getByRole("button", { name: "Actions for Frontend Engineer" }),
		);
		const menu = await screen.findByRole("menu");
		expect(
			within(menu).queryByRole("menuitem", { name: "Publish" }),
		).toBeNull();
		await user.click(within(menu).getByRole("menuitem", { name: "Close" }));

		const dialog = await screen.findByRole("dialog", {
			name: "Close this job?",
		});
		expect(dialog).toHaveTextContent('"Frontend Engineer"');
		await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(api.writes()).toEqual([]);
	});

	it("closes a job once confirmed", async () => {
		const api = mockRecruiterJobsApi([frontend]);
		const { user } = renderJobsPage();
		await jobRows();

		await user.click(
			screen.getByRole("button", { name: "Actions for Frontend Engineer" }),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Close" }));
		const dialog = await screen.findByRole("dialog", {
			name: "Close this job?",
		});
		await user.click(within(dialog).getByRole("button", { name: "Close job" }));

		expect(
			await screen.findByText('"Frontend Engineer" closed'),
		).toBeInTheDocument();
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(api.writes()).toEqual([
			`POST /api/v1/recruiter/jobs/${frontend.id}/close`,
		]);
	});

	it("reports a failed action without changing the job", async () => {
		mockRecruiterJobsApi([analyst]);
		server.use(
			http.post(apiUrl("/recruiter/jobs/:jobId/publish"), () =>
				apiError(409, "conflict", "A published job cannot be published"),
			),
		);
		const { user } = renderJobsPage();
		await jobRows();

		await user.click(
			screen.getByRole("button", { name: "Actions for Data Analyst" }),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Publish" }));

		expect(
			await screen.findByText("A published job cannot be published"),
		).toBeInTheDocument();
		const row = screen
			.getByRole("link", { name: "Data Analyst" })
			.closest("tr");
		expect(within(row as HTMLElement).getByText("Draft")).toBeInTheDocument();
	});

	it("opens the edit page from the row menu", async () => {
		mockRecruiterJobsApi([analyst]);
		const { user, router } = renderJobsPage();
		await jobRows();

		await user.click(
			screen.getByRole("button", { name: "Actions for Data Analyst" }),
		);
		await user.click(await screen.findByRole("menuitem", { name: "Edit" }));

		expect(router.state.location.pathname).toBe(jobEditPath(analyst.id));
	});

	it("is not available to candidates", async () => {
		signInAs("candidate");
		const { router } = renderRoute(PATHS.recruiterJobs);

		await waitFor(() =>
			expect(router.state.location.pathname).toBe(PATHS.candidateHome),
		);
	});
});
