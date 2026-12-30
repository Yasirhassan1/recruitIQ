import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { jobDetailsPath, PATHS } from "../../../app/paths";
import { formatDate } from "../../../lib/format/formatDate";
import { signInAs } from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { makeApplicationDto } from "../../applications/test/applicationFixtures";
import {
	makePublishedJobDto,
	mockJobBoardApi,
} from "../../jobs/test/jobFixtures";
import {
	FILLED_PROFILE_DTO,
	mockCandidateProfileApi,
} from "../../profile/test/profileFixtures";
import {
	makeCandidateDashboardDto,
	mockDashboardApi,
	stageCounts,
} from "../test/dashboardFixtures";

function application(
	title: string,
	status: "new" | "ai_screened" | "shortlisted",
	isOpen = true,
) {
	const base = makeApplicationDto({ status });
	return { ...base, job: { ...base.job, title, is_open: isOpen } };
}

const busyDashboard = makeCandidateDashboardDto({
	applications: stageCounts({
		new: 1,
		ai_screened: 2,
		shortlisted: 1,
		rejected: 1,
	}),
	recent_applications: [
		application("Frontend Engineer", "ai_screened"),
		application("Data Analyst", "shortlisted"),
		application("QA Engineer", "new", false),
	],
	resumes: { count: 2, limit: 5 },
});

const jobs = [
	makePublishedJobDto({
		id: "30000000-0000-4000-8000-000000000001",
		title: "Oldest",
		published_at: "2026-12-01T10:00:00Z",
	}),
	makePublishedJobDto({
		id: "30000000-0000-4000-8000-000000000002",
		title: "Product Designer",
		published_at: "2026-12-20T10:00:00Z",
	}),
	makePublishedJobDto({
		id: "30000000-0000-4000-8000-000000000003",
		title: "Backend Engineer",
		published_at: "2026-12-28T10:00:00Z",
	}),
	makePublishedJobDto({
		id: "30000000-0000-4000-8000-000000000004",
		title: "Support Lead",
		published_at: "2026-12-10T10:00:00Z",
	}),
];

function renderDashboard() {
	signInAs("candidate", { full_name: "Cara Khan" });
	return renderRoute(PATHS.candidateHome);
}

function statValue(label: string) {
	const card = screen.getByRole("region", { name: label });
	return within(card).getByText(/^[\d,]+$/).textContent;
}

async function loaded() {
	await waitFor(() =>
		expect(
			screen.getByRole("region", { name: "Applications" }),
		).toHaveAttribute("aria-busy", "false"),
	);
}

beforeEach(() => {
	mockCandidateProfileApi();
});

describe("CandidateDashboardPage", () => {
	it("greets the candidate and links to the job board", async () => {
		mockDashboardApi({ candidate: busyDashboard });
		mockJobBoardApi(jobs);
		renderDashboard();

		expect(
			await screen.findByRole("heading", {
				level: 1,
				name: "Welcome back, Cara",
			}),
		).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Find jobs" })).toHaveAttribute(
			"href",
			PATHS.jobBoard,
		);
	});

	it("counts applications, with New and AI Screened shown as in review", async () => {
		mockDashboardApi({ candidate: busyDashboard });
		mockJobBoardApi(jobs);
		renderDashboard();
		await loaded();

		expect(statValue("Applications")).toBe("5");
		expect(statValue("In review")).toBe("3");
		expect(statValue("Shortlisted")).toBe("1");
		expect(statValue("Hired")).toBe("0");
	});

	it("lists recent applications with where each stands", async () => {
		mockDashboardApi({ candidate: busyDashboard });
		mockJobBoardApi(jobs);
		renderDashboard();
		await loaded();

		const list = screen.getByRole("list", { name: "Recent applications" });
		const titles = within(list)
			.getAllByRole("heading", { level: 3 })
			.map((heading) => heading.textContent);
		expect(titles).toEqual([
			"Frontend Engineer",
			"Data Analyst",
			"QA Engineer",
		]);
		expect(within(list).getByText("In review")).toBeInTheDocument();
		expect(within(list).getByText("Shortlisted")).toBeInTheDocument();
		// The AI step is never named to candidates.
		expect(within(list).queryByText(/AI Screened/)).toBe(null);
		expect(
			within(list).getByRole("link", { name: "Frontend Engineer" }),
		).toHaveAttribute(
			"href",
			jobDetailsPath(busyDashboard.recent_applications[0]?.job.id ?? ""),
		);
		expect(within(list).queryByRole("link", { name: "QA Engineer" })).toBe(
			null,
		);
		expect(screen.getByRole("link", { name: "View all" })).toHaveAttribute(
			"href",
			PATHS.myApplications,
		);
	});

	it("summarises the candidate's resumes", async () => {
		mockDashboardApi({ candidate: busyDashboard });
		mockJobBoardApi(jobs);
		renderDashboard();
		await loaded();

		const card = screen.getByRole("region", { name: "Your resumes" });
		expect(within(card).getByText("2 of 5 uploaded")).toBeInTheDocument();
		expect(within(card).getByRole("link", { name: "Manage" })).toHaveAttribute(
			"href",
			PATHS.resumes,
		);
	});

	it("shows the three newest jobs", async () => {
		mockDashboardApi({ candidate: busyDashboard });
		const board = mockJobBoardApi(jobs);
		renderDashboard();

		const list = await screen.findByRole("list", { name: "Newest jobs" });
		await waitFor(() => expect(list).toHaveAttribute("aria-busy", "false"));
		expect(
			within(list)
				.getAllByRole("heading", { level: 3 })
				.map((heading) => heading.textContent),
		).toEqual(["Backend Engineer", "Product Designer", "Support Lead"]);
		expect(
			within(list).getByRole("link", { name: "Backend Engineer" }),
		).toHaveAttribute(
			"href",
			jobDetailsPath("30000000-0000-4000-8000-000000000003"),
		);
		expect(
			within(list).getByText(`Posted ${formatDate("2026-12-28T10:00:00Z")}`),
		).toBeInTheDocument();
		const query = board.requests.at(-1)?.searchParams;
		expect(query?.get("sort")).toBe("-published_at");
		expect(query?.get("page_size")).toBe("3");
		expect(screen.getByRole("link", { name: "Browse all" })).toHaveAttribute(
			"href",
			PATHS.jobBoard,
		);
	});

	it("guides a new candidate to upload a resume and apply", async () => {
		mockDashboardApi({ candidate: makeCandidateDashboardDto() });
		mockJobBoardApi([]);
		renderDashboard();
		await loaded();

		expect(statValue("Applications")).toBe("0");
		expect(
			screen.getByText(/You haven't applied to any jobs yet/),
		).toBeInTheDocument();
		const resumes = screen.getByRole("region", { name: "Your resumes" });
		expect(
			within(resumes).getByRole("link", { name: "Upload a resume" }),
		).toHaveAttribute("href", PATHS.resumes);
		expect(
			await screen.findByText("There are no open jobs right now."),
		).toBeInTheDocument();
	});

	it("asks a candidate with an empty profile to complete it", async () => {
		mockDashboardApi({ candidate: makeCandidateDashboardDto() });
		mockJobBoardApi([]);
		renderDashboard();

		const card = await screen.findByRole("region", { name: "Your profile" });
		expect(
			await within(card).findByRole("link", { name: "Complete your profile" }),
		).toHaveAttribute("href", PATHS.candidateProfile);
		expect(
			within(card).queryByRole("link", { name: "Edit" }),
		).not.toBeInTheDocument();
	});

	it("shows the headline and location of a filled-in profile", async () => {
		mockCandidateProfileApi({ profile: FILLED_PROFILE_DTO });
		mockDashboardApi({ candidate: makeCandidateDashboardDto() });
		mockJobBoardApi([]);
		renderDashboard();

		const card = await screen.findByRole("region", { name: "Your profile" });
		expect(await within(card).findByText("Frontend engineer")).toBeVisible();
		expect(within(card).getByText("Skardu, Pakistan")).toBeVisible();
		expect(within(card).getByRole("link", { name: "Edit" })).toHaveAttribute(
			"href",
			PATHS.candidateProfile,
		);
		expect(
			within(card).queryByRole("link", { name: "Complete your profile" }),
		).not.toBeInTheDocument();
	});

	it("lets the candidate retry when their profile fails to load", async () => {
		const requests = mockCandidateProfileApi({ profile: null });
		mockDashboardApi({ candidate: makeCandidateDashboardDto() });
		mockJobBoardApi([]);
		const { user } = renderDashboard();

		const card = await screen.findByRole("region", { name: "Your profile" });
		expect(
			await within(card).findByText(/We couldn't load your profile/),
		).toBeVisible();
		mockCandidateProfileApi({ profile: FILLED_PROFILE_DTO });
		await user.click(within(card).getByRole("button", { name: "Retry" }));

		expect(await within(card).findByText("Frontend engineer")).toBeVisible();
		expect(requests.gets).toBe(1);
	});

	it("reports a failed load and retries", async () => {
		const requests = mockDashboardApi({ candidate: [null, busyDashboard] });
		mockJobBoardApi(jobs);
		const { user } = renderDashboard();

		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent("Something went wrong");
		await user.click(within(alert).getByRole("button", { name: "Retry" }));

		await loaded();
		expect(statValue("Applications")).toBe("5");
		expect(requests.candidate).toBe(2);
	});
});
