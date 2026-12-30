import { screen, waitFor, within } from "@testing-library/react";
import { http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { jobApplicantsPath, jobEditPath, PATHS } from "../../../app/paths";
import { formatDate } from "../../../lib/format/formatDate";
import { startDownload } from "../../../lib/startDownload";
import { apiError, signInAs } from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { apiUrl, server } from "../../../test/server";
import type { JobDto } from "../../jobs/api/recruiterJobsApi";
import { makeJobDto, mockRecruiterJobsApi } from "../../jobs/test/jobFixtures";
import { downloadLink } from "../../resumes/test/resumeFixtures";
import type { ApplicantDto } from "../api/applicantsApi";
import { makeApplicantDto, mockApplicantsApi } from "../test/applicantFixtures";

vi.mock("../../../lib/startDownload", () => ({ startDownload: vi.fn() }));

const job = makeJobDto({ title: "Frontend Engineer", status: "published" });

const zara = makeApplicantDto({
	fullName: "Zara Ali",
	email: "zara@example.com",
	applied_at: "2026-12-01T09:00:00Z",
});
const adam = makeApplicantDto({
	fullName: "adam Shah",
	email: "adam@mail.test",
	status: "shortlisted",
	applied_at: "2026-12-02T09:00:00Z",
});
const bilal = makeApplicantDto({
	fullName: "Bilal Raza",
	email: "bilal@example.com",
	status: "rejected",
	applied_at: "2026-12-03T09:00:00Z",
});
const hana = makeApplicantDto({
	fullName: "Hana Noor",
	email: "hana@example.com",
	status: "hired",
	applied_at: "2026-11-30T09:00:00Z",
});

function setup({
	applicants = [zara, adam, bilal],
	jobDto = job,
	search = "",
}: {
	applicants?: ApplicantDto[];
	jobDto?: JobDto;
	search?: string;
} = {}) {
	mockRecruiterJobsApi([jobDto]);
	const api = mockApplicantsApi(jobDto.id, applicants);
	signInAs("recruiter");
	const result = renderRoute(`${jobApplicantsPath(jobDto.id)}${search}`);
	return { api, ...result };
}

async function applicantNames() {
	const table = await screen.findByRole("table", { name: "Applicants" });
	await waitFor(() => expect(table).toHaveAttribute("aria-busy", "false"));
	return within(table)
		.getAllByRole("row")
		.slice(1)
		.map((row) => within(row).getAllByRole("paragraph")[0]?.textContent);
}

function rowFor(name: string) {
	const row = screen.getByText(name).closest("tr");
	if (!row) throw new Error(`No row for ${name}`);
	return within(row);
}

type User = ReturnType<typeof setup>["user"];

async function chooseMove(user: User, name: string, action: string) {
	await user.click(await screen.findByRole("button", { name: `Move ${name}` }));
	await user.click(await screen.findByRole("menuitem", { name: action }));
}

async function confirmDialog(user: User, button: string) {
	const dialog = await screen.findByRole("dialog");
	await user.click(within(dialog).getByRole("button", { name: button }));
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

describe("ApplicantsPage", () => {
	beforeEach(() => {
		vi.mocked(startDownload).mockClear();
	});

	it("downloads the resume an applicant sent, under its own name", async () => {
		const { api, user } = setup();
		await applicantNames();

		await user.click(
			screen.getByRole("button", { name: "Download Zara Ali's resume" }),
		);

		await waitFor(() =>
			expect(startDownload).toHaveBeenCalledExactlyOnceWith(
				downloadLink("zara-ali.pdf").url,
			),
		);
		expect(api.resumeDownloads).toEqual([zara.id]);
	});

	it("offers no download for applications made without a resume", async () => {
		const legacy = makeApplicantDto({ fullName: "Old Timer", resume: null });
		setup({ applicants: [legacy, hana] });
		await applicantNames();

		expect(
			screen.queryByRole("button", { name: "Download Old Timer's resume" }),
		).toBeNull();
		// Hired applicants have no moves left, but their resume stays available.
		expect(
			screen.getByRole("button", { name: "Download Hana Noor's resume" }),
		).toBeInTheDocument();
	});

	it("reports a failed resume download", async () => {
		const { user } = setup();
		await applicantNames();
		server.use(
			http.get(
				apiUrl("/recruiter/applications/:applicationId/resume/download-url"),
				() =>
					apiError(503, "service_unavailable", "File storage is unavailable"),
			),
		);

		await user.click(
			screen.getByRole("button", { name: "Download Zara Ali's resume" }),
		);

		expect(
			await screen.findByText("File storage is unavailable"),
		).toBeInTheDocument();
		expect(startDownload).not.toHaveBeenCalled();
	});

	it("shows the job and its applicants, newest first", async () => {
		setup();

		expect(
			await screen.findByRole("heading", {
				level: 1,
				name: "Frontend Engineer",
			}),
		).toBeInTheDocument();
		expect(await applicantNames()).toEqual([
			"Bilal Raza",
			"adam Shah",
			"Zara Ali",
		]);
		const row = rowFor("Zara Ali");
		expect(row.getByText("zara@example.com")).toBeInTheDocument();
		expect(row.getByText(formatDate(zara.applied_at))).toBeInTheDocument();
		expect(row.getByText("New")).toBeInTheDocument();
		expect(rowFor("adam Shah").getByText("Shortlisted")).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Edit job" })).toHaveAttribute(
			"href",
			jobEditPath(job.id),
		);
		expect(screen.getByRole("link", { name: "All jobs" })).toHaveAttribute(
			"href",
			PATHS.recruiterJobs,
		);
	});

	it("keeps the table's hidden header label inside its scroll area", async () => {
		setup();

		const table = await screen.findByRole("table", { name: "Applicants" });

		// The "Actions" label is absolutely positioned; without a positioned
		// scroll container it escapes and widens the page on phones.
		expect(table.parentElement).toHaveStyle({ position: "relative" });
	});

	it("shows skeleton rows while the applicants load", async () => {
		mockRecruiterJobsApi([job]);
		mockApplicantsApi(job.id);
		server.use(
			http.get(
				apiUrl(`/recruiter/jobs/${job.id}/applications`),
				() => new Promise<never>(() => {}),
			),
		);
		signInAs("recruiter");
		renderRoute(jobApplicantsPath(job.id));

		const table = await screen.findByRole("table", { name: "Applicants" });
		expect(table).toHaveAttribute("aria-busy", "true");
	});

	it("counts applicants per stage in the tabs", async () => {
		setup({ applicants: [zara, adam, bilal, hana] });

		const tabs = await screen.findByRole("tablist", {
			name: "Filter by stage",
		});
		await waitFor(() =>
			expect(
				within(tabs).getByRole("tab", { name: "All 4" }),
			).toBeInTheDocument(),
		);
		for (const name of [
			"New 1",
			"AI Screened 0",
			"Shortlisted 1",
			"Rejected 1",
			"Hired 1",
		]) {
			expect(within(tabs).getByRole("tab", { name })).toBeInTheDocument();
		}
	});

	it("filters by stage from the tabs and keeps it in the URL", async () => {
		const { api, user, router } = setup();
		await applicantNames();

		await user.click(screen.getByRole("tab", { name: /^Shortlisted/ }));

		await waitFor(async () =>
			expect(await applicantNames()).toEqual(["adam Shah"]),
		);
		expect(api.lastListQuery()).toMatchObject({ status: "shortlisted" });
		expect(router.state.location.search).toBe("?stage=shortlisted");

		await user.click(screen.getByRole("tab", { name: /^All/ }));
		await waitFor(async () => expect(await applicantNames()).toHaveLength(3));
		expect(api.lastListQuery()).not.toHaveProperty("status");
	});

	it("reads stage, search and sort from the URL and ignores invalid values", async () => {
		const { api } = setup({ search: "?stage=interviewing&sort=salary&q=zara" });

		expect(await applicantNames()).toEqual(["Zara Ali"]);
		expect(api.lastListQuery()).toEqual({
			search: "zara",
			sort: "-applied_at",
			page: "1",
			page_size: "20",
		});
		expect(screen.getByRole("tab", { name: /^All/ })).toHaveAttribute(
			"aria-selected",
			"true",
		);
		expect(
			screen.getByRole("searchbox", { name: "Search by name or email" }),
		).toHaveValue("zara");
	});

	it("searches by name or email, and the stage counts follow the search", async () => {
		const { api, user } = setup();
		await applicantNames();

		await user.type(
			screen.getByRole("searchbox", { name: "Search by name or email" }),
			"example.com",
		);

		await waitFor(async () =>
			expect(await applicantNames()).toEqual(["Bilal Raza", "Zara Ali"]),
		);
		expect(api.lastListQuery()).toMatchObject({ search: "example.com" });
		await waitFor(() =>
			expect(api.lastCountsQuery()).toEqual({ search: "example.com" }),
		);
		expect(
			await screen.findByRole("tab", { name: "All 2" }),
		).toBeInTheDocument();
	});

	it("sorts applicants", async () => {
		const { api, user } = setup();
		await applicantNames();

		await user.click(screen.getByRole("combobox", { name: "Sort" }));
		await user.click(await screen.findByRole("option", { name: "Name (A–Z)" }));

		await waitFor(async () =>
			expect(await applicantNames()).toEqual([
				"adam Shah",
				"Bilal Raza",
				"Zara Ali",
			]),
		);
		expect(api.lastListQuery()).toMatchObject({ sort: "name" });
	});

	it("pages through applicants and goes back to page one when filtering", async () => {
		const many = Array.from({ length: 12 }, (_, index) =>
			makeApplicantDto({
				fullName: `Candidate ${String(index + 1).padStart(2, "0")}`,
				email: `c${index}@example.com`,
				applied_at: `2026-12-${String(index + 1).padStart(2, "0")}T09:00:00Z`,
			}),
		);
		const { api, user, router } = setup({
			applicants: many,
			search: "?size=10",
		});
		expect(await applicantNames()).toHaveLength(10);

		await user.click(screen.getByRole("button", { name: "Go to next page" }));

		await waitFor(async () =>
			expect(await applicantNames()).toEqual(["Candidate 02", "Candidate 01"]),
		);
		expect(api.lastListQuery()).toMatchObject({ page: "2", page_size: "10" });

		await user.click(screen.getByRole("tab", { name: /^New/ }));
		await waitFor(() =>
			expect(api.lastListQuery()).toMatchObject({ page: "1", status: "new" }),
		);
		expect(router.state.location.search).not.toContain("page=");
	});

	it("offers only the moves allowed from each stage", async () => {
		const { user } = setup({ applicants: [zara, adam, bilal, hana] });
		await applicantNames();

		const menuItems = async (name: string) => {
			await user.click(screen.getByRole("button", { name: `Move ${name}` }));
			const menu = await screen.findByRole("menu");
			const items = within(menu)
				.getAllByRole("menuitem")
				.map((item) => item.textContent);
			await user.keyboard("{Escape}");
			await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
			return items;
		};

		expect(await menuItems("Zara Ali")).toEqual(["Shortlist", "Reject"]);
		expect(await menuItems("adam Shah")).toEqual(["Mark as hired", "Reject"]);
		expect(await menuItems("Bilal Raza")).toEqual(["Shortlist"]);
		expect(
			screen.queryByRole("button", { name: "Move Hana Noor" }),
		).not.toBeInTheDocument();
	});

	it("shortlists straight away and updates the row and the counts", async () => {
		const { api, user } = setup();
		await applicantNames();
		expect(
			await screen.findByRole("tab", { name: "Shortlisted 1" }),
		).toBeInTheDocument();

		await chooseMove(user, "Zara Ali", "Shortlist");

		expect(
			await screen.findByText("Zara Ali moved to Shortlisted"),
		).toBeInTheDocument();
		expect(api.moves).toEqual([
			{ id: zara.id, body: { status: "shortlisted" } },
		]);
		await waitFor(() =>
			expect(rowFor("Zara Ali").getByText("Shortlisted")).toBeInTheDocument(),
		);
		expect(
			await screen.findByRole("tab", { name: "Shortlisted 2" }),
		).toBeInTheDocument();
		expect(screen.getByRole("tab", { name: "New 0" })).toBeInTheDocument();
	});

	it("disables only the moving applicant's actions while the move is saved", async () => {
		const { user } = setup();
		await applicantNames();
		server.use(
			http.patch(
				apiUrl("/recruiter/applications/:applicationId"),
				() => new Promise<never>(() => {}),
			),
		);

		await chooseMove(user, "Zara Ali", "Shortlist");

		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: "Move Zara Ali" }),
			).toBeDisabled(),
		);
		expect(
			screen.getByRole("button", { name: "Move adam Shah" }),
		).toBeEnabled();
	});

	it("asks before rejecting, and cancelling changes nothing", async () => {
		const { api, user } = setup();
		await applicantNames();

		await chooseMove(user, "Zara Ali", "Reject");
		const dialog = await screen.findByRole("dialog", {
			name: "Reject Zara Ali?",
		});
		expect(
			within(dialog).getByText(/You can shortlist them again later/),
		).toBeInTheDocument();
		await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
		expect(api.moves).toEqual([]);

		await chooseMove(user, "Zara Ali", "Reject");
		await confirmDialog(user, "Reject");

		expect(
			await screen.findByText("Zara Ali moved to Rejected"),
		).toBeInTheDocument();
		expect(api.moves).toEqual([{ id: zara.id, body: { status: "rejected" } }]);
		await waitFor(() =>
			expect(rowFor("Zara Ali").getByText("Rejected")).toBeInTheDocument(),
		);
	});

	it("asks before hiring, then hired applicants have no further moves", async () => {
		const { api, user } = setup();
		await applicantNames();

		await chooseMove(user, "adam Shah", "Mark as hired");
		expect(
			await screen.findByRole("dialog", { name: "Mark adam Shah as hired?" }),
		).toHaveTextContent("Hired is the final stage");
		await confirmDialog(user, "Mark as hired");

		expect(
			await screen.findByText("adam Shah moved to Hired"),
		).toBeInTheDocument();
		expect(api.moves).toEqual([{ id: adam.id, body: { status: "hired" } }]);
		await waitFor(() =>
			expect(
				screen.queryByRole("button", { name: "Move adam Shah" }),
			).not.toBeInTheDocument(),
		);
	});

	it("reports a refused move and refreshes the list", async () => {
		const { api, user } = setup();
		await applicantNames();
		// Someone else rejects Zara while this page still shows her as new.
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
		await waitFor(() =>
			expect(rowFor("Zara Ali").getByText("Hired")).toBeInTheDocument(),
		);
	});

	it("explains an empty pipeline, with a hint for draft jobs", async () => {
		const draft = makeJobDto({ title: "Draft role", status: "draft" });
		setup({ applicants: [], jobDto: draft });

		expect(
			await screen.findByRole("heading", { name: "No applicants yet" }),
		).toBeInTheDocument();
		expect(
			screen.getByText("Publish this job so candidates can find it and apply."),
		).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
	});

	it("offers to clear filters when nothing matches", async () => {
		const { user, api } = setup({ search: "?stage=hired&q=zara" });

		expect(
			await screen.findByRole("heading", { name: "No applicants match" }),
		).toBeInTheDocument();
		await user.click(screen.getByRole("button", { name: "Clear filters" }));

		expect(await applicantNames()).toHaveLength(3);
		expect(api.lastListQuery()).not.toHaveProperty("search");
		expect(
			screen.getByRole("searchbox", { name: "Search by name or email" }),
		).toHaveValue("");
	});

	it("shows 'Job not found' for unknown jobs and other recruiters' jobs", async () => {
		mockRecruiterJobsApi([]);
		const missingId = "99999999-0000-4000-8000-000000000000";
		mockApplicantsApi(missingId);
		server.use(
			http.get(apiUrl(`/recruiter/jobs/${missingId}/applications*`), () =>
				apiError(404, "not_found", "Job not found"),
			),
		);
		signInAs("recruiter");
		renderRoute(jobApplicantsPath(missingId));

		expect(
			await screen.findByRole("heading", { level: 1, name: "Job not found" }),
		).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Back to jobs" })).toHaveAttribute(
			"href",
			PATHS.recruiterJobs,
		);
	});

	it("lets the recruiter retry when the applicants fail to load", async () => {
		const { user } = setup();
		let failures = 1;
		server.use(
			http.get(apiUrl(`/recruiter/jobs/${job.id}/applications`), () => {
				if (failures-- > 0) {
					return apiError(500, "internal_error", "Something went wrong");
				}
				return undefined;
			}),
		);

		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent("Something went wrong");
		await user.click(within(alert).getByRole("button", { name: "Retry" }));

		expect(await applicantNames()).toHaveLength(3);
	});
});
