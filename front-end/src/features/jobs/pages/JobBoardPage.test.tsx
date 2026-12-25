import { screen, waitFor, within } from "@testing-library/react";
import { http } from "msw";
import { describe, expect, it } from "vitest";
import { jobDetailsPath, PATHS } from "../../../app/paths";
import { apiError, signInAs } from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { apiUrl, server } from "../../../test/server";
import { mockApplicationsApi } from "../../applications/test/applicationFixtures";
import { mockResumesApi } from "../../resumes/test/resumeFixtures";
import { makePublishedJobDto, mockJobBoardApi } from "../test/jobFixtures";

const frontend = makePublishedJobDto({
	title: "Frontend Engineer",
	location: "Skardu",
	workplace_type: "hybrid",
	min_experience_years: 2,
	required_skills: [
		"React",
		"TypeScript",
		"CSS",
		"Testing",
		"Vite",
		"MUI",
		"Git",
	],
	published_at: "2026-12-03T10:00:00Z",
});
const analyst = makePublishedJobDto({
	title: "Data Analyst",
	description:
		"Turn hiring data into weekly reports using SQL and Python dashboards.",
	location: null,
	employment_type: "contract",
	workplace_type: "remote",
	min_experience_years: 0,
	required_skills: [],
	published_at: "2026-12-02T10:00:00Z",
});
const designer = makePublishedJobDto({
	title: "Product Designer",
	employment_type: "part_time",
	workplace_type: "on_site",
	min_experience_years: null,
	published_at: "2026-12-01T10:00:00Z",
});

function renderBoard(path: string = PATHS.jobBoard) {
	signInAs("candidate");
	return renderRoute(path);
}

async function resultTitles() {
	const results = await screen.findByLabelText("Job results");
	await waitFor(() => expect(results).toHaveAttribute("aria-busy", "false"));
	return within(results)
		.queryAllByRole("heading", { level: 2 })
		.map((heading) => heading.textContent);
}

describe("JobBoardPage", () => {
	it("lists open jobs, most recent first, with their key facts", async () => {
		mockJobBoardApi([designer, analyst, frontend]);
		renderBoard();

		expect(await resultTitles()).toEqual([
			"Frontend Engineer",
			"Data Analyst",
			"Product Designer",
		]);
		expect(screen.getByRole("status")).toHaveTextContent("3 jobs");

		const first = within(screen.getAllByRole("article")[0]);
		expect(first.getByText("Full-time")).toBeInTheDocument();
		expect(first.getByText("Hybrid · Skardu")).toBeInTheDocument();
		expect(first.getByText("2+ years experience")).toBeInTheDocument();
		// Five skills, then a count of the rest.
		expect(first.getByText("+2 more")).toBeInTheDocument();
		expect(first.queryByText("Git")).toBeNull();

		const second = within(screen.getAllByRole("article")[1]);
		expect(second.getByText("Remote")).toBeInTheDocument();
		expect(second.getByText("No experience required")).toBeInTheDocument();
		expect(second.queryByRole("list", { name: "Required skills" })).toBeNull();
	});

	it("opens a job from its card", async () => {
		mockJobBoardApi([frontend]);
		mockApplicationsApi({ openJobs: [frontend] });
		mockResumesApi();
		const { user, router } = renderBoard();
		await resultTitles();

		await user.click(screen.getByRole("link", { name: "Frontend Engineer" }));

		expect(router.state.location.pathname).toBe(jobDetailsPath(frontend.id));
		expect(
			await screen.findByRole("heading", {
				level: 1,
				name: "Frontend Engineer",
			}),
		).toBeInTheDocument();
	});

	it("shows placeholder cards while loading", async () => {
		server.use(http.get(apiUrl("/jobs"), () => new Promise<never>(() => {})));
		renderBoard();

		const results = await screen.findByLabelText("Job results");
		expect(results).toHaveAttribute("aria-busy", "true");
		expect(results.children).toHaveLength(3);
		expect(within(results).queryByRole("heading")).toBeNull();
	});

	it("searches titles and descriptions after the user stops typing", async () => {
		const api = mockJobBoardApi([designer, analyst, frontend]);
		const { user, router } = renderBoard();
		await resultTitles();

		await user.type(
			screen.getByRole("searchbox", { name: "Search jobs" }),
			"python",
		);

		await waitFor(async () =>
			expect(await resultTitles()).toEqual(["Data Analyst"]),
		);
		expect(router.state.location.search).toBe("?q=python");
		expect(
			api.requests.filter((url) => url.searchParams.has("search")),
		).toHaveLength(1);
		expect(screen.getByRole("status")).toHaveTextContent("1 job");
	});

	it("filters by employment type and workplace", async () => {
		const api = mockJobBoardApi([designer, analyst, frontend]);
		const { user, router } = renderBoard();
		await resultTitles();

		await user.click(screen.getByRole("combobox", { name: "Employment type" }));
		await user.click(await screen.findByRole("option", { name: "Contract" }));
		await waitFor(async () =>
			expect(await resultTitles()).toEqual(["Data Analyst"]),
		);

		await user.click(screen.getByRole("combobox", { name: "Workplace" }));
		await user.click(await screen.findByRole("option", { name: "On-site" }));

		expect(
			await screen.findByRole("heading", { name: "No jobs match your search" }),
		).toBeInTheDocument();
		expect(router.state.location.search).toBe(
			"?type=contract&workplace=on_site",
		);
		expect(api.lastQuery()).toMatchObject({
			employment_type: "contract",
			workplace_type: "on_site",
		});

		await user.click(screen.getByRole("combobox", { name: "Workplace" }));
		await user.click(await screen.findByRole("option", { name: "Any" }));
		await waitFor(async () =>
			expect(await resultTitles()).toEqual(["Data Analyst"]),
		);
		expect(router.state.location.search).toBe("?type=contract");
	});

	it("sorts by title", async () => {
		const api = mockJobBoardApi([designer, analyst, frontend]);
		const { user } = renderBoard();
		await resultTitles();

		await user.click(screen.getByRole("combobox", { name: "Sort" }));
		await user.click(
			await screen.findByRole("option", { name: "Title A to Z" }),
		);

		await waitFor(async () =>
			expect(await resultTitles()).toEqual([
				"Data Analyst",
				"Frontend Engineer",
				"Product Designer",
			]),
		);
		expect(api.lastQuery().sort).toBe("title");
	});

	it("clears every filter from an empty result", async () => {
		mockJobBoardApi([designer, analyst, frontend]);
		const { user, router } = renderBoard(
			`${PATHS.jobBoard}?q=zzz&type=internship`,
		);

		expect(
			await screen.findByRole("heading", { name: "No jobs match your search" }),
		).toBeInTheDocument();

		await user.click(screen.getByRole("button", { name: "Clear filters" }));

		await waitFor(async () => expect(await resultTitles()).toHaveLength(3));
		expect(screen.getByRole("searchbox", { name: "Search jobs" })).toHaveValue(
			"",
		);
		await new Promise((resolve) => setTimeout(resolve, 400));
		expect(router.state.location.search).toBe("");
	});

	it("says when there are no open jobs at all", async () => {
		mockJobBoardApi([]);
		renderBoard();

		expect(
			await screen.findByRole("heading", { name: "No open jobs right now" }),
		).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
	});

	it("pages through results ten at a time", async () => {
		const many = Array.from({ length: 12 }, (_, index) =>
			makePublishedJobDto({
				title: `Role ${String(index + 1).padStart(2, "0")}`,
				published_at: `2026-11-${String(index + 1).padStart(2, "0")}T00:00:00Z`,
			}),
		);
		const api = mockJobBoardApi(many);
		const { user, router } = renderBoard();

		expect(await resultTitles()).toHaveLength(10);
		expect(api.lastQuery().page_size).toBe("10");

		await user.click(screen.getByRole("button", { name: "Go to page 2" }));

		await waitFor(async () =>
			expect(await resultTitles()).toEqual(["Role 02", "Role 01"]),
		);
		expect(router.state.location.search).toBe("?page=2");
		expect(screen.getByRole("status")).toHaveTextContent("12 jobs");
	});

	it("goes back to the first page when a filter changes", async () => {
		const many = Array.from({ length: 12 }, (_, index) =>
			makePublishedJobDto({
				title: `Role ${String(index + 1).padStart(2, "0")}`,
				employment_type: index < 11 ? "full_time" : "contract",
				published_at: `2026-11-${String(index + 1).padStart(2, "0")}T00:00:00Z`,
			}),
		);
		const api = mockJobBoardApi(many);
		const { user, router } = renderBoard(`${PATHS.jobBoard}?page=2`);
		expect(await resultTitles()).toEqual(["Role 02", "Role 01"]);

		await user.click(screen.getByRole("combobox", { name: "Employment type" }));
		await user.click(await screen.findByRole("option", { name: "Contract" }));

		await waitFor(async () =>
			expect(await resultTitles()).toEqual(["Role 12"]),
		);
		expect(router.state.location.search).toBe("?type=contract");
		expect(api.lastQuery().page).toBe("1");
	});

	it("hides pagination when everything fits on one page", async () => {
		mockJobBoardApi([frontend]);
		renderBoard();
		await resultTitles();

		expect(
			screen.queryByRole("navigation", { name: /pagination/i }),
		).toBeNull();
	});

	it("ignores invalid filters in the URL", async () => {
		const api = mockJobBoardApi([frontend]);
		renderBoard(
			`${PATHS.jobBoard}?type=gig&workplace=mars&sort=-salary&page=x`,
		);
		await resultTitles();

		expect(api.lastQuery()).toEqual({
			sort: "-published_at",
			page: "1",
			page_size: "10",
		});
	});

	it("shows an error with a retry", async () => {
		mockJobBoardApi([frontend]);
		server.use(
			http.get(
				apiUrl("/jobs"),
				() => apiError(503, "unavailable", "Service unavailable"),
				{ once: true },
			),
		);
		const { user } = renderBoard();

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Service unavailable",
		);

		await user.click(screen.getByRole("button", { name: "Retry" }));
		expect(await resultTitles()).toEqual(["Frontend Engineer"]);
	});

	it("is only for candidates", async () => {
		signInAs("recruiter");
		const { router } = renderRoute(PATHS.jobBoard);

		await waitFor(() =>
			expect(router.state.location.pathname).toBe(PATHS.recruiterHome),
		);
	});
});
