import { screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";
import { jobApplicantsPath } from "../../../app/paths";
import { signInAs } from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { apiUrl, server } from "../../../test/server";
import { makeJobDto, mockRecruiterJobsApi } from "../../jobs/test/jobFixtures";
import type { ApplicantDto } from "../api/applicantsApi";
import {
	EMPTY_CANDIDATE_PROFILE_DTO,
	makeApplicantDto,
	mockApplicantsApi,
} from "../test/applicantFixtures";

// Refresh quickly, so waiting for screening to finish takes milliseconds.
vi.mock("../../screening/polling", () => ({
	SCREENING_POLL_INTERVAL_MS: 50,
}));

const job = makeJobDto({ title: "Frontend Engineer", status: "published" });

const scored = makeApplicantDto({
	fullName: "Zara Ali",
	email: "zara@example.com",
	status: "ai_screened",
	match_score: 72,
	applied_at: "2026-12-03T09:00:00Z",
});
const top = makeApplicantDto({
	fullName: "Omar Farooq",
	email: "omar@example.com",
	status: "ai_screened",
	match_score: 91,
	applied_at: "2026-12-01T09:00:00Z",
});
const screening = makeApplicantDto({
	fullName: "Adam Shah",
	email: "adam@example.com",
	match_score: null,
	screening: "in_progress",
	applied_at: "2026-12-04T09:00:00Z",
});
const failed = makeApplicantDto({
	fullName: "Bilal Raza",
	email: "bilal@example.com",
	match_score: null,
	screening: "failed",
	applied_at: "2026-12-02T09:00:00Z",
});
const noResume = makeApplicantDto({
	fullName: "Hana Noor",
	email: "hana@example.com",
	resume: null,
	match_score: null,
	screening: "unavailable",
	applied_at: "2026-11-30T09:00:00Z",
});

function setup(applicants: ApplicantDto[], search = "") {
	mockRecruiterJobsApi([job]);
	const api = mockApplicantsApi(job.id, applicants);
	signInAs("recruiter");
	const result = renderRoute(`${jobApplicantsPath(job.id)}${search}`);
	return { api, ...result };
}

async function rowFor(name: string) {
	const row = (await screen.findByText(name)).closest("tr");
	if (!row) throw new Error(`No row for ${name}`);
	return within(row);
}

async function openMatch(
	user: ReturnType<typeof setup>["user"],
	name: string,
	score: number,
) {
	await user.click(
		await screen.findByRole("button", {
			name: `${score}% match for ${name}. Show why`,
		}),
	);
	return within(await screen.findByRole("dialog", { name: name }));
}

describe("AI screening on the applicants page", () => {
	it("shows each applicant's match, or why there is none", async () => {
		setup([scored, screening, failed, noResume]);

		expect((await rowFor("Zara Ali")).getByText("72% match")).toBeVisible();
		expect((await rowFor("Adam Shah")).getByText("Screening")).toBeVisible();
		expect((await rowFor("Bilal Raza")).getByText("Not scored")).toBeVisible();
		expect((await rowFor("Hana Noor")).getByText("No resume")).toBeVisible();
	});

	it("explains a match: its parts, the skills behind it and the parsed resume", async () => {
		const { api, user } = setup([scored]);

		const drawer = await openMatch(user, "Zara Ali", 72);

		expect(await drawer.findByText("Overall match")).toBeVisible();
		expect(drawer.getByText("72")).toBeVisible();
		// Education is left out: the job sets no requirement.
		for (const [part, value, weight] of [
			["Skills", 67, "53%"],
			["Experience", 100, "29%"],
			["Profile relevance", 40, "18%"],
		]) {
			expect(
				drawer.getByRole("progressbar", {
					name: `${part}: ${value} out of 100`,
				}),
			).toBeVisible();
			expect(drawer.getByText(`${weight} of score`)).toBeVisible();
		}
		expect(
			drawer.queryByRole("progressbar", { name: /^Education/ }),
		).toBeNull();
		expect(
			drawer.getByText(/job sets no requirement: Education/),
		).toBeVisible();
		expect(drawer.getByText("2 of 3 required skills")).toBeVisible();
		const matched = drawer.getByRole("list", { name: "Matched skills" });
		expect(within(matched).getByText("React")).toBeVisible();
		const missing = drawer.getByRole("list", { name: "Missing skills" });
		expect(within(missing).getByText("GraphQL")).toBeVisible();
		expect(drawer.getByText("Extracted from the resume")).toBeVisible();
		expect(drawer.getByText("Frontend Engineer")).toBeVisible();
		expect(
			drawer.getByText("Bachelor's degree, Computer Science"),
		).toBeVisible();
		expect(api.screeningRequests).toEqual([scored.id]);

		await user.click(drawer.getByRole("button", { name: "Close" }));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	});

	it("explains why a failed applicant has no match", async () => {
		const { user } = setup([failed]);

		await user.click(await screen.findByText("Not scored"));

		// The pill is not a button; failures are explained by its tooltip.
		expect(
			await screen.findByRole("tooltip", { name: /couldn't be screened/ }),
		).toBeVisible();
	});

	it("updates scores and stages by itself once screening finishes", async () => {
		const { api } = setup([screening]);
		expect((await rowFor("Adam Shah")).getByText("Screening")).toBeVisible();

		// The worker scores the application and moves it to AI Screened.
		api.applicants.set(screening.id, {
			...screening,
			status: "ai_screened",
			match_score: 84,
			screening: "complete",
		});

		const row = await rowFor("Adam Shah");
		expect(await row.findByText("84% match")).toBeVisible();
		expect(row.getByText("AI Screened")).toBeVisible();
		await waitFor(() =>
			expect(
				screen.getByRole("tab", { name: /AI Screened/ }),
			).toHaveTextContent("1"),
		);
	});

	it("stops checking once nothing is being screened", async () => {
		const { api } = setup([scored]);
		await rowFor("Zara Ali");
		const requests = api.listQueries().length;

		await new Promise((resolve) => setTimeout(resolve, 300));

		expect(api.listQueries()).toHaveLength(requests);
	});

	it("sorts by best match, unscored applicants last", async () => {
		const { api, router, user } = setup([scored, screening, top]);
		await rowFor("Zara Ali");

		await user.click(screen.getByRole("combobox", { name: "Sort" }));
		await user.click(await screen.findByRole("option", { name: "Best match" }));

		await waitFor(() =>
			expect(api.lastListQuery()).toMatchObject({ sort: "-match_score" }),
		);
		expect(router.state.location.search).toContain("sort=-match_score");
		const table = screen.getByRole("table", { name: "Applicants" });
		await waitFor(() =>
			expect(
				within(table)
					.getAllByRole("row")
					.slice(1)
					.map((row) => within(row).getAllByRole("paragraph")[0].textContent),
			).toEqual(["Omar Farooq", "Zara Ali", "Adam Shah"]),
		);
	});

	it("opens the explanation from a board card", async () => {
		const { user } = setup([scored], "?view=board");
		await screen.findByRole("group", { name: "Hiring pipeline" });

		const drawer = await openMatch(user, "Zara Ali", 72);

		expect(await drawer.findByText("Overall match")).toBeVisible();
	});

	it("never undoes a card move that is still saving", async () => {
		const { api, user } = setup([scored, screening], "?view=board");
		const shortlisted = () =>
			document.querySelector<HTMLElement>('[data-board-column="shortlisted"]');
		await screen.findByRole("group", { name: "Hiring pipeline" });
		api.holdMoves();

		await user.click(
			await screen.findByRole("button", { name: "Move Zara Ali" }),
		);
		await user.click(
			await screen.findByRole("menuitem", { name: "Shortlist" }),
		);
		await waitFor(() =>
			expect(within(shortlisted() as HTMLElement).getByText("Zara Ali")),
		);
		// Several refresh ticks pass while the server is still saving.
		await new Promise((resolve) => setTimeout(resolve, 300));

		expect(
			within(shortlisted() as HTMLElement).getByText("Zara Ali"),
		).toBeVisible();
		api.releaseMoves();
	});

	it("shows how to reach the applicant, from their email and profile", async () => {
		const { user } = setup([scored]);

		const drawer = await openMatch(user, "Zara Ali", 72);

		const contact = within(
			await drawer.findByRole("list", { name: "Contact details" }),
		);
		expect(
			contact.getByRole("link", { name: "zara@example.com" }),
		).toHaveAttribute("href", "mailto:zara@example.com");
		expect(contact.getByText("Lahore, Pakistan")).toBeVisible();
		expect(
			contact.getByRole("link", {
				name: "LinkedIn: linkedin.com/in/cara-lee (opens in a new tab)",
			}),
		).toHaveAttribute("href", "https://www.linkedin.com/in/cara-lee/");
		expect(
			drawer.getByText(
				"Frontend engineer focused on accessible design systems",
			),
		).toBeVisible();
	});

	it("shows only the email of an applicant without a profile", async () => {
		const { user } = setup([scored]);
		server.use(
			http.get(apiUrl("/recruiter/applications/:id/screening"), () =>
				HttpResponse.json({
					state: "in_progress",
					score: null,
					profile: null,
					candidate_profile: EMPTY_CANDIDATE_PROFILE_DTO,
				}),
			),
		);

		const drawer = await openMatch(user, "Zara Ali", 72);

		const contact = within(
			await drawer.findByRole("list", { name: "Contact details" }),
		);
		expect(contact.getAllByRole("listitem")).toHaveLength(1);
		expect(contact.getByText("zara@example.com")).toBeVisible();
	});

	it("says when screening is still running for the open applicant", async () => {
		const { user } = setup([scored]);
		server.use(
			http.get(apiUrl("/recruiter/applications/:id/screening"), () =>
				HttpResponse.json({
					state: "in_progress",
					score: null,
					profile: null,
					candidate_profile: EMPTY_CANDIDATE_PROFILE_DTO,
				}),
			),
		);

		const drawer = await openMatch(user, "Zara Ali", 72);

		expect(await drawer.findByText(/Screening this resume/)).toBeVisible();
	});

	it("lets the recruiter retry when the explanation fails to load", async () => {
		const { user } = setup([scored]);
		let fail = true;
		server.use(
			http.get(apiUrl("/recruiter/applications/:id/screening"), () =>
				fail
					? HttpResponse.json(
							{ error: { code: "internal_error", message: "Boom" } },
							{ status: 500 },
						)
					: undefined,
			),
		);

		const drawer = await openMatch(user, "Zara Ali", 72);
		expect(await drawer.findByRole("alert")).toHaveTextContent("Boom");

		fail = false;
		await user.click(drawer.getByRole("button", { name: "Retry" }));

		expect(await drawer.findByText("Overall match")).toBeVisible();
	});
});
