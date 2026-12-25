import { screen, waitFor, within } from "@testing-library/react";
import { http } from "msw";
import { describe, expect, it } from "vitest";
import { jobDetailsPath, PATHS } from "../../../app/paths";
import { formatDate } from "../../../lib/format/formatDate";
import { apiError, signInAs } from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { apiUrl, server } from "../../../test/server";
import { mockJobBoardApi } from "../../jobs/test/jobFixtures";
import type { ApplicationDto } from "../api/applicationsApi";
import {
	makeApplicationDto,
	mockApplicationsApi,
} from "../test/applicationFixtures";

function application(
	title: string,
	appliedAt: string,
	overrides: Partial<ApplicationDto> = {},
	job: Partial<ApplicationDto["job"]> = {},
): ApplicationDto {
	const base = makeApplicationDto();
	return {
		...base,
		applied_at: appliedAt,
		...overrides,
		job: { ...base.job, title, ...job },
	};
}

function renderPage(path: string = PATHS.myApplications) {
	signInAs("candidate");
	return renderRoute(path);
}

async function rows() {
	const list = await screen.findByRole("list", { name: "Applications" });
	await waitFor(() => expect(list).toHaveAttribute("aria-busy", "false"));
	return within(list)
		.getAllByRole("listitem")
		.filter((item) => item.querySelector("h2"));
}

describe("MyApplicationsPage", () => {
	it("lists applications newest first with their status", async () => {
		mockApplicationsApi({
			applications: [
				application("Data Analyst", "2026-12-01T09:00:00Z", {
					status: "rejected",
				}),
				application("Frontend Engineer", "2026-12-08T09:00:00Z", {
					status: "shortlisted",
				}),
			],
		});
		renderPage();

		const [first, second] = await rows();
		expect(within(first).getByRole("heading")).toHaveTextContent(
			"Frontend Engineer",
		);
		expect(within(first).getByText("Shortlisted")).toBeInTheDocument();
		expect(
			within(first).getByText(`Applied ${formatDate("2026-12-08T09:00:00Z")}`),
		).toBeInTheDocument();
		expect(
			within(first).getByText("Full-time · Hybrid · Skardu"),
		).toBeInTheDocument();
		expect(within(second).getByText("Not selected")).toBeInTheDocument();
	});

	it("links open jobs to their page, but not closed ones", async () => {
		const open = application("Frontend Engineer", "2026-12-08T09:00:00Z");
		mockApplicationsApi({
			applications: [
				open,
				application(
					"Filled Role",
					"2026-12-01T09:00:00Z",
					{},
					{ is_open: false },
				),
			],
		});
		renderPage();

		const [openRow, closedRow] = await rows();
		expect(
			within(openRow).getByRole("link", { name: "Frontend Engineer" }),
		).toHaveAttribute("href", jobDetailsPath(open.job.id));
		expect(within(closedRow).queryByRole("link")).toBeNull();
		expect(
			within(closedRow).getByText(/This job is closed/),
		).toBeInTheDocument();
	});

	it("explains every stage in candidate-friendly words", async () => {
		mockApplicationsApi({
			applications: (["new", "ai_screened", "hired"] as const).map(
				(status, index) =>
					application(`Role ${index}`, `2026-12-0${index + 1}T09:00:00Z`, {
						status,
					}),
			),
		});
		renderPage();

		await rows();
		expect(screen.getByText("Submitted")).toBeInTheDocument();
		expect(screen.getByText("In review")).toBeInTheDocument();
		expect(screen.getByText("Hired")).toBeInTheDocument();
		expect(screen.queryByText(/ai.screened/i)).toBeNull();
	});

	it("points to the job board when there are no applications", async () => {
		mockApplicationsApi();
		mockJobBoardApi([]);
		const { user, router } = renderPage();

		expect(
			await screen.findByRole("heading", { name: "No applications yet" }),
		).toBeInTheDocument();

		await user.click(screen.getByRole("link", { name: "Find jobs" }));
		expect(router.state.location.pathname).toBe(PATHS.jobBoard);
	});

	it("pages through applications", async () => {
		mockApplicationsApi({
			applications: Array.from({ length: 12 }, (_, index) =>
				application(
					`Role ${String(index + 1).padStart(2, "0")}`,
					`2026-11-${String(index + 1).padStart(2, "0")}T09:00:00Z`,
				),
			),
		});
		const { user, router } = renderPage();
		expect(await rows()).toHaveLength(10);

		await user.click(screen.getByRole("button", { name: "Go to page 2" }));

		await waitFor(async () => {
			const titles = (await rows()).map(
				(row) => within(row).getByRole("heading").textContent,
			);
			expect(titles).toEqual(["Role 02", "Role 01"]);
		});
		expect(router.state.location.search).toBe("?page=2");
	});

	it("shows an error with a retry", async () => {
		mockApplicationsApi({
			applications: [application("Frontend Engineer", "2026-12-08T09:00:00Z")],
		});
		server.use(
			http.get(
				apiUrl("/applications"),
				() => apiError(500, "internal_error", "Something went wrong"),
				{ once: true },
			),
		);
		const { user } = renderPage();

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Something went wrong",
		);
		await user.click(screen.getByRole("button", { name: "Retry" }));

		expect(await rows()).toHaveLength(1);
	});

	it("is only for candidates", async () => {
		signInAs("recruiter");
		const { router } = renderRoute(PATHS.myApplications);

		await waitFor(() =>
			expect(router.state.location.pathname).toBe(PATHS.recruiterHome),
		);
	});
});
