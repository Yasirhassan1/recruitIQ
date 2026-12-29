import { screen, waitFor, within } from "@testing-library/react";
import { delay, HttpResponse, http } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { jobApplicantsPath } from "../../../app/paths";
import { signInAs } from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { apiUrl, server } from "../../../test/server";
import {
	APPLICATION_STATUSES,
	type ApplicationStatus,
} from "../../applications/types";
import { makeJobDto, mockRecruiterJobsApi } from "../../jobs/test/jobFixtures";
import type { ApplicantDto } from "../api/applicantsApi";
import { BOARD_PAGE_SIZE } from "../hooks/useApplicants";
import { makeApplicantDto, mockApplicantsApi } from "../test/applicantFixtures";

const job = makeJobDto({ title: "Frontend Engineer", status: "published" });

const zara = makeApplicantDto({
	fullName: "Zara Ali",
	email: "zara@example.com",
	applied_at: "2026-12-05T09:00:00Z",
});
const omar = makeApplicantDto({
	fullName: "Omar Farooq",
	email: "omar@example.com",
	applied_at: "2026-12-04T09:00:00Z",
});
const adam = makeApplicantDto({
	fullName: "Adam Shah",
	email: "adam@mail.test",
	status: "shortlisted",
});
const hana = makeApplicantDto({
	fullName: "Hana Noor",
	email: "hana@example.com",
	status: "hired",
});

function setup({
	applicants = [zara, omar, adam, hana],
	search = "?view=board",
}: {
	applicants?: ApplicantDto[];
	search?: string;
} = {}) {
	mockRecruiterJobsApi([job]);
	const api = mockApplicantsApi(job.id, applicants);
	signInAs("recruiter");
	const result = renderRoute(`${jobApplicantsPath(job.id)}${search}`);
	return { api, ...result };
}

type User = ReturnType<typeof setup>["user"];

function column(stage: ApplicationStatus) {
	const section = document.querySelector<HTMLElement>(
		`[data-board-column="${stage}"]`,
	);
	if (!section) throw new Error(`No ${stage} column`);
	return section;
}

/** Card names in a column, once it has loaded. */
async function namesIn(stage: ApplicationStatus) {
	const section = column(stage);
	await waitFor(() =>
		expect(within(section).queryByLabelText(/^Loading/)).toBeNull(),
	);
	return within(section)
		.queryAllByRole("listitem")
		.map((item) => within(item).getAllByRole("paragraph")[0]?.textContent);
}

async function boardLoaded() {
	await screen.findByRole("group", { name: "Hiring pipeline" });
	for (const stage of APPLICATION_STATUSES) await namesIn(stage);
}

async function chooseMove(user: User, name: string, action: string) {
	await user.click(await screen.findByRole("button", { name: `Move ${name}` }));
	await user.click(await screen.findByRole("menuitem", { name: action }));
}

describe("Applicant board", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("switches from the list to the board and keeps the view in the URL", async () => {
		const { router, user } = setup({ search: "" });
		await screen.findByRole("table", { name: "Applicants" });

		await user.click(screen.getByRole("button", { name: "Board" }));

		await boardLoaded();
		expect(router.state.location.search).toBe("?view=board");
		expect(screen.queryByRole("table")).toBeNull();
		// Columns replace the stage tabs.
		expect(screen.queryByRole("tablist")).toBeNull();
		expect(screen.getByRole("button", { name: "Board" })).toHaveAttribute(
			"aria-pressed",
			"true",
		);

		await user.click(screen.getByRole("button", { name: "List" }));

		expect(
			await screen.findByRole("table", { name: "Applicants" }),
		).toBeInTheDocument();
		expect(router.state.location.search).toBe("");
	});

	it("shows a column per stage with its applicants and count", async () => {
		setup();
		await boardLoaded();

		const headings = screen
			.getAllByRole("heading", { level: 2 })
			.map((heading) => heading.textContent);
		expect(headings).toEqual([
			"New",
			"AI Screened",
			"Shortlisted",
			"Rejected",
			"Hired",
		]);
		expect(await namesIn("new")).toEqual(["Zara Ali", "Omar Farooq"]);
		expect(await namesIn("shortlisted")).toEqual(["Adam Shah"]);
		expect(await namesIn("hired")).toEqual(["Hana Noor"]);
		expect(
			within(column("new")).getByLabelText("2 applicants"),
		).toBeInTheDocument();
		expect(
			within(column("rejected")).getByText("No applicants"),
		).toBeInTheDocument();
	});

	it("loads each column by stage, and search and sort apply to every column", async () => {
		const { api, user } = setup({ search: "?view=board&sort=name" });
		await boardLoaded();
		expect(await namesIn("new")).toEqual(["Omar Farooq", "Zara Ali"]);
		// One request per column; the list view's unfiltered query is not made.
		const queries = api.listQueries();
		expect(queries.map((query) => query.status).sort()).toEqual(
			[...APPLICATION_STATUSES].sort(),
		);
		for (const query of queries) {
			expect(query).toMatchObject({
				sort: "name",
				page_size: String(BOARD_PAGE_SIZE),
			});
		}

		await user.type(screen.getByLabelText("Search by name or email"), "zara");

		await waitFor(async () =>
			expect(await namesIn("new")).toEqual(["Zara Ali"]),
		);
		expect(await namesIn("shortlisted")).toEqual([]);
	});

	it("loads more cards in a long column", async () => {
		const many = Array.from({ length: BOARD_PAGE_SIZE + 5 }, (_, index) =>
			makeApplicantDto({
				fullName: `Applicant ${String(index + 1).padStart(2, "0")}`,
				applied_at: `2026-12-01T09:${String(59 - index).padStart(2, "0")}:00Z`,
			}),
		);
		const { user } = setup({ applicants: many });
		await boardLoaded();
		expect(await namesIn("new")).toHaveLength(BOARD_PAGE_SIZE);

		await user.click(
			within(column("new")).getByRole("button", { name: "Load more" }),
		);

		await waitFor(async () =>
			expect(await namesIn("new")).toHaveLength(BOARD_PAGE_SIZE + 5),
		);
		expect(
			within(column("new")).queryByRole("button", { name: "Load more" }),
		).toBeNull();
	});

	it("moves a card at once and keeps it there once saved", async () => {
		const { api, user } = setup();
		await boardLoaded();
		api.holdMoves();

		await chooseMove(user, "Zara Ali", "Shortlist");

		// Shown in its new column while the server is still answering.
		await waitFor(async () =>
			expect(await namesIn("shortlisted")).toContain("Zara Ali"),
		);
		expect(await namesIn("new")).toEqual(["Omar Farooq"]);
		expect(
			within(column("shortlisted")).getByLabelText("2 applicants"),
		).toBeInTheDocument();

		api.releaseMoves();

		expect(
			await screen.findByText("Zara Ali moved to Shortlisted"),
		).toBeInTheDocument();
		expect(await namesIn("shortlisted")).toEqual(
			expect.arrayContaining(["Zara Ali", "Adam Shah"]),
		);
		expect(api.moves).toEqual([
			{ id: zara.id, body: { status: "shortlisted" } },
		]);
	});

	it("explains when the server refuses a move", async () => {
		const { api, user } = setup();
		await boardLoaded();
		// Someone else hired Zara while this board still shows her as new.
		const current = api.applicants.get(zara.id) as ApplicantDto;
		api.applicants.set(zara.id, {
			...current,
			status: "hired",
			next_statuses: [],
		});

		await chooseMove(user, "Zara Ali", "Shortlist");

		expect(
			await screen.findByText(
				"A hired application cannot be moved to shortlisted",
			),
		).toBeInTheDocument();
		await waitFor(async () =>
			expect(await namesIn("hired")).toContain("Zara Ali"),
		);
		expect(await namesIn("shortlisted")).toEqual(["Adam Shah"]);
	});

	it("puts the card back at once when a move fails", async () => {
		const { user } = setup();
		await boardLoaded();
		let refuse = () => {};
		const refused = new Promise<void>((resolve) => {
			refuse = resolve;
		});
		server.use(
			// The refresh after the failure never arrives, so only the rollback
			// can put the card back.
			http.get(apiUrl(`/recruiter/jobs/${job.id}/applications`), async () => {
				await delay("infinite");
			}),
			http.get(
				apiUrl(`/recruiter/jobs/${job.id}/applications/stage-counts`),
				async () => {
					await delay("infinite");
				},
			),
			http.patch(apiUrl("/recruiter/applications/:id"), async () => {
				await refused;
				return HttpResponse.json(
					{ error: { code: "conflict", message: "Already moved" } },
					{ status: 409 },
				);
			}),
		);

		await chooseMove(user, "Zara Ali", "Shortlist");
		await waitFor(async () =>
			expect(await namesIn("shortlisted")).toContain("Zara Ali"),
		);

		refuse();

		await waitFor(async () =>
			expect(await namesIn("new")).toEqual(["Zara Ali", "Omar Farooq"]),
		);
		expect(await namesIn("shortlisted")).toEqual(["Adam Shah"]);
		expect(
			within(column("new")).getByLabelText("2 applicants"),
		).toBeInTheDocument();
	});

	it("asks before rejecting from the board", async () => {
		const { user } = setup();
		await boardLoaded();

		await chooseMove(user, "Zara Ali", "Reject");
		const dialog = await screen.findByRole("dialog", {
			name: "Reject Zara Ali?",
		});
		await user.click(within(dialog).getByRole("button", { name: "Reject" }));

		await waitFor(async () =>
			expect(await namesIn("rejected")).toEqual(["Zara Ali"]),
		);
	});

	it("offers no drag handle for hired applicants, whose stage is final", async () => {
		setup();
		await boardLoaded();

		expect(
			screen.getByRole("button", { name: "Drag Zara Ali to another stage" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "Drag Hana Noor to another stage" }),
		).toBeNull();
	});

	it("lets a column that failed to load be retried", async () => {
		let failures = 1;
		mockRecruiterJobsApi([job]);
		const api = mockApplicantsApi(job.id, [zara, adam]);
		server.use(
			http.get(
				apiUrl(`/recruiter/jobs/${job.id}/applications`),
				({ request }) => {
					const status = new URL(request.url).searchParams.get("status");
					if (status === "shortlisted" && failures > 0) {
						failures -= 1;
						return HttpResponse.json(
							{ error: { code: "http_error", message: "Service Unavailable" } },
							{ status: 503 },
						);
					}
					return undefined;
				},
			),
		);
		signInAs("recruiter");
		const { user } = renderRoute(`${jobApplicantsPath(job.id)}?view=board`);

		const section = await waitFor(() => column("shortlisted"));
		await within(section).findByText("Service Unavailable");
		expect(await namesIn("new")).toEqual(["Zara Ali"]);

		await user.click(within(section).getByRole("button", { name: "Retry" }));

		await waitFor(async () =>
			expect(await namesIn("shortlisted")).toEqual(["Adam Shah"]),
		);
		expect(api.lastListQuery()).toMatchObject({ status: "shortlisted" });
	});

	it("explains an empty pipeline instead of empty columns", async () => {
		setup({ applicants: [] });

		expect(
			await screen.findByRole("heading", { name: "No applicants yet" }),
		).toBeInTheDocument();
		expect(screen.queryByRole("group", { name: "Hiring pipeline" })).toBeNull();
	});

	describe("dragging with the keyboard", () => {
		const COLUMN_GAP = 300;
		const COLUMN_WIDTH = 280;

		/**
		 * jsdom has no layout, so give every element the box it would have on
		 * the board: columns side by side, and cards near the top of theirs.
		 */
		function layOutBoard() {
			vi.spyOn(
				HTMLElement.prototype,
				"getBoundingClientRect",
			).mockImplementation(function (this: HTMLElement) {
				const stage = this.closest("[data-board-column]")?.getAttribute(
					"data-board-column",
				);
				const stages: readonly string[] = APPLICATION_STATUSES;
				const index = stage ? stages.indexOf(stage) : -1;
				const left = Math.max(index, 0) * COLUMN_GAP;
				const isColumn = this.hasAttribute("data-drop-state");
				const box = isColumn
					? { left, top: 40, width: COLUMN_WIDTH, height: 600 }
					: { left: left + 8, top: 48, width: COLUMN_WIDTH - 16, height: 80 };
				return DOMRect.fromRect({
					x: box.left,
					y: box.top,
					width: box.width,
					height: box.height,
				});
			});
		}

		it("picks a card up, moves it to the next allowed stage and drops it", async () => {
			const { api, user } = setup();
			await boardLoaded();
			layOutBoard();
			const handle = screen.getByRole("button", {
				name: "Drag Zara Ali to another stage",
			});

			handle.focus();
			await user.keyboard(" ");
			// Only the stages Zara can move to accept her.
			await waitFor(() =>
				expect(
					column("shortlisted").querySelector("[data-drop-state]"),
				).toHaveAttribute("data-drop-state", "allowed"),
			);
			expect(
				column("hired").querySelector("[data-drop-state]"),
			).toHaveAttribute("data-drop-state", "blocked");
			expect(
				await screen.findByText(
					"Picked up Zara Ali. Can move to: Shortlisted, Rejected.",
				),
			).toBeInTheDocument();

			// "AI Screened" is skipped: it does not accept her.
			await user.keyboard("{ArrowRight}");
			expect(
				await screen.findByText("Zara Ali is over Shortlisted."),
			).toBeInTheDocument();
			await user.keyboard(" ");

			await waitFor(async () =>
				expect(await namesIn("shortlisted")).toContain("Zara Ali"),
			);
			expect(api.moves).toEqual([
				{ id: zara.id, body: { status: "shortlisted" } },
			]);
		});

		it("asks before a drop that rejects", async () => {
			const { user } = setup();
			await boardLoaded();
			layOutBoard();

			screen
				.getByRole("button", { name: "Drag Zara Ali to another stage" })
				.focus();
			await user.keyboard(" ");
			await user.keyboard("{ArrowRight}{ArrowRight}");
			expect(
				await screen.findByText("Zara Ali is over Rejected."),
			).toBeInTheDocument();
			await user.keyboard(" ");

			expect(
				await screen.findByRole("dialog", { name: "Reject Zara Ali?" }),
			).toBeInTheDocument();
		});

		it("changes nothing when the drag is cancelled", async () => {
			const { api, user } = setup();
			await boardLoaded();
			layOutBoard();

			screen
				.getByRole("button", { name: "Drag Zara Ali to another stage" })
				.focus();
			await user.keyboard(" ");
			await user.keyboard("{ArrowRight}");
			await user.keyboard("{Escape}");

			expect(
				await screen.findByText("Moving Zara Ali was cancelled."),
			).toBeInTheDocument();
			expect(await namesIn("new")).toEqual(["Zara Ali", "Omar Farooq"]);
			expect(api.moves).toEqual([]);
			expect(
				column("hired").querySelector("[data-drop-state]"),
			).toHaveAttribute("data-drop-state", "idle");
		});
	});
});
