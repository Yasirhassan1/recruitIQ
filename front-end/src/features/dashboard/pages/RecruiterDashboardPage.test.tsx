import { act, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { jobApplicantsPath, PATHS } from "../../../app/paths";
import { formatDate } from "../../../lib/format/formatDate";
import { signInAs } from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { mockRecruiterJobsApi } from "../../jobs/test/jobFixtures";
import type { RecruiterDashboardDto } from "../api/dashboardApi";
import {
	makeDashboardApplicantDto,
	makeRecruiterDashboardDto,
	mockDashboardApi,
	stageCounts,
} from "../test/dashboardFixtures";

vi.mock("../../screening/polling", () => ({
	SCREENING_POLL_INTERVAL_MS: 50,
}));

const DATA_JOB = {
	id: "20000000-0000-4000-8000-000000000002",
	title: "Data Analyst",
};

const busyDashboard: RecruiterDashboardDto = makeRecruiterDashboardDto({
	jobs: { draft: 1, published: 3, closed: 2, total: 6 },
	pipeline: stageCounts({
		new: 3,
		ai_screened: 2,
		shortlisted: 2,
		rejected: 2,
		hired: 1,
	}),
	top_matches: [
		makeDashboardApplicantDto({
			fullName: "Zara Ali",
			status: "ai_screened",
			match_score: 94,
		}),
		makeDashboardApplicantDto({
			fullName: "Omar Farooq",
			status: "ai_screened",
			match_score: 61,
			job: DATA_JOB,
		}),
	],
	recent_applicants: [
		makeDashboardApplicantDto({
			fullName: "Hana Noor",
			status: "new",
			match_score: null,
			screening: "in_progress",
			applied_at: "2026-12-29T10:00:00Z",
		}),
		makeDashboardApplicantDto({
			fullName: "Bilal Raza",
			status: "shortlisted",
			match_score: 77,
			job: DATA_JOB,
		}),
	],
});

/** The same data with nothing left to screen, so the page doesn't poll. */
const settledDashboard: RecruiterDashboardDto = {
	...busyDashboard,
	recent_applicants: busyDashboard.recent_applicants.filter(
		(applicant) => applicant.screening === "complete",
	),
};

function renderDashboard() {
	signInAs("recruiter", { full_name: "Rita Rahman" });
	return renderRoute(PATHS.recruiterHome);
}

function statValue(label: string) {
	const card = screen.getByRole("region", { name: label });
	return within(card).getByText(/^[\d,]+$/).textContent;
}

async function loaded() {
	await waitFor(() =>
		expect(screen.getByRole("region", { name: "Open jobs" })).toHaveAttribute(
			"aria-busy",
			"false",
		),
	);
}

function listNames(name: string): string[] {
	const list = screen.getByRole("list", { name });
	return within(list)
		.getAllByRole("heading", { level: 3 })
		.map((heading) => heading.textContent ?? "");
}

describe("RecruiterDashboardPage", () => {
	it("greets the recruiter and links to posting a job", async () => {
		mockDashboardApi({ recruiter: busyDashboard });
		renderDashboard();

		expect(
			await screen.findByRole("heading", {
				level: 1,
				name: "Welcome back, Rita",
			}),
		).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Post a job" })).toHaveAttribute(
			"href",
			PATHS.newJob,
		);
	});

	it("shows the headline numbers", async () => {
		mockDashboardApi({ recruiter: busyDashboard });
		renderDashboard();
		await loaded();

		expect(statValue("Open jobs")).toBe("3");
		expect(
			within(screen.getByRole("region", { name: "Open jobs" })).getByText(
				"1 draft · 2 closed",
			),
		).toBeInTheDocument();
		expect(statValue("Applicants")).toBe("10");
		expect(statValue("Shortlisted")).toBe("2");
		expect(statValue("Hired")).toBe("1");
	});

	it("shows skeletons while loading", async () => {
		mockDashboardApi({ recruiter: busyDashboard });
		renderDashboard();

		expect(
			await screen.findByRole("region", { name: "Open jobs" }),
		).toHaveAttribute("aria-busy", "true");
		expect(
			screen.getByRole("list", { name: "Top matches to review" }),
		).toHaveAttribute("aria-busy", "true");
		await loaded();
	});

	it("breaks the pipeline down by stage, in pipeline order", async () => {
		mockDashboardApi({ recruiter: busyDashboard });
		renderDashboard();
		await loaded();

		const stages = within(
			screen.getByRole("list", { name: "Applicants per stage" }),
		).getAllByRole("listitem");
		expect(stages.map((stage) => stage.textContent)).toEqual([
			"New3 · 30%",
			"AI Screened2 · 20%",
			"Shortlisted2 · 20%",
			"Rejected2 · 20%",
			"Hired1 · 10%",
		]);
		expect(screen.getByTestId("stage-bar-new")).toHaveStyle({ width: "30%" });
		expect(screen.getByTestId("stage-bar-hired")).toHaveStyle({ width: "10%" });
	});

	it("lists the top matches with their job and score", async () => {
		mockDashboardApi({ recruiter: busyDashboard });
		renderDashboard();
		await loaded();

		expect(listNames("Top matches to review")).toEqual([
			"Zara Ali",
			"Omar Farooq",
		]);
		const list = screen.getByRole("list", { name: "Top matches to review" });
		expect(
			within(list).getByRole("link", { name: "Data Analyst" }),
		).toHaveAttribute("href", jobApplicantsPath(DATA_JOB.id));
		expect(
			within(list).getByRole("button", {
				name: "94% match for Zara Ali. Show why",
			}),
		).toBeInTheDocument();
	});

	it("opens the match explanation from a score", async () => {
		const requests = mockDashboardApi({ recruiter: busyDashboard });
		const { user } = renderDashboard();
		await loaded();

		await user.click(
			screen.getByRole("button", { name: "94% match for Zara Ali. Show why" }),
		);

		const drawer = await screen.findByRole("dialog", { name: "Zara Ali" });
		expect(
			await within(drawer).findByRole("progressbar", {
				name: /^Skills: \d+ out of 100$/,
			}),
		).toBeInTheDocument();
		expect(requests.screening).toEqual([busyDashboard.top_matches[0]?.id]);
	});

	it("lists recent applicants with their stage, and follows screening", async () => {
		const scored = {
			...busyDashboard,
			recent_applicants: busyDashboard.recent_applicants.map((applicant) =>
				applicant.candidate.full_name === "Hana Noor"
					? {
							...applicant,
							status: "ai_screened" as const,
							match_score: 58,
							screening: "complete" as const,
						}
					: applicant,
			),
		};
		const requests = mockDashboardApi({
			recruiter: [busyDashboard, scored],
		});
		renderDashboard();
		await loaded();

		const list = screen.getByRole("list", { name: "Recent applicants" });
		expect(listNames("Recent applicants")).toEqual(["Hana Noor", "Bilal Raza"]);
		expect(within(list).getByText("Screening")).toBeInTheDocument();
		expect(within(list).getByText("Shortlisted")).toBeInTheDocument();
		expect(
			within(list).getByText(`Applied ${formatDate("2026-12-29T10:00:00Z")}`, {
				exact: false,
			}),
		).toBeInTheDocument();

		expect(
			await within(list).findByRole("button", {
				name: "58% match for Hana Noor. Show why",
			}),
		).toBeInTheDocument();
		expect(within(list).getByText("AI Screened")).toBeInTheDocument();
		const requestsWhenDone = requests.recruiter;
		await new Promise((resolve) => setTimeout(resolve, 200));
		expect(requests.recruiter).toBe(requestsWhenDone);
	});

	it("loads fresh numbers on every visit", async () => {
		const requests = mockDashboardApi({ recruiter: settledDashboard });
		mockRecruiterJobsApi([]);
		const { user, router, queryClient } = renderDashboard();
		// As in the app, data counts as fresh for a while; the dashboard must
		// still reload, because stages change on other pages.
		queryClient.setDefaultOptions({
			queries: {
				...queryClient.getDefaultOptions().queries,
				staleTime: 30_000,
			},
		});
		await loaded();

		await user.click(screen.getByRole("link", { name: "View jobs" }));
		await screen.findByRole("heading", { level: 1, name: "Jobs" });
		await act(() => router.navigate(PATHS.recruiterHome));
		await loaded();

		await waitFor(() => expect(requests.recruiter).toBe(2));
	});

	it("explains each empty section for a new recruiter", async () => {
		mockDashboardApi({ recruiter: makeRecruiterDashboardDto() });
		renderDashboard();
		await loaded();

		expect(statValue("Open jobs")).toBe("0");
		expect(
			screen.getByText(/No applicants yet\. Publish a job/),
		).toBeInTheDocument();
		expect(
			screen.getByText(/No scored applicants are waiting for review/),
		).toBeInTheDocument();
		expect(
			screen.getByText("No one has applied to your jobs yet."),
		).toBeInTheDocument();
		expect(screen.queryByRole("list", { name: "Applicants per stage" })).toBe(
			null,
		);
	});

	it("reports a failed load and retries", async () => {
		const requests = mockDashboardApi({
			recruiter: [null, settledDashboard],
		});
		const { user } = renderDashboard();

		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent("Something went wrong");
		await user.click(within(alert).getByRole("button", { name: "Retry" }));

		await loaded();
		expect(statValue("Open jobs")).toBe("3");
		expect(requests.recruiter).toBe(2);
	});
});
