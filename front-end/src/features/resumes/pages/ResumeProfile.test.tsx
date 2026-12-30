import { screen, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vitest";
import { PATHS } from "../../../app/paths";
import { signInAs } from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { apiUrl, server } from "../../../test/server";
import { PROFILE_DTO } from "../../applicants/test/applicantFixtures";
import type { ResumeProfileStatusDto } from "../../screening/api/screeningApi";
import { makeResumeDto, mockResumesApi } from "../test/resumeFixtures";

vi.mock("../../screening/polling", () => ({
	SCREENING_POLL_INTERVAL_MS: 50,
}));

const resume = makeResumeDto({ file_name: "cv-2026.pdf" });

/** Serves the profile endpoint; change `status.current` to change its answer. */
function mockProfile(initial: ResumeProfileStatusDto) {
	const status = { current: initial };
	const requests: string[] = [];
	server.use(
		http.get(apiUrl("/resumes/:resumeId/profile"), ({ params }) => {
			requests.push(String(params.resumeId));
			return HttpResponse.json(status.current);
		}),
	);
	return { status, requests };
}

async function openDetails() {
	mockResumesApi([resume]);
	signInAs("candidate");
	const { user } = renderRoute(PATHS.resumes);
	await user.click(
		await screen.findByRole("button", {
			name: "View extracted details of cv-2026.pdf",
		}),
	);
	const dialog = within(
		await screen.findByRole("dialog", { name: "What we extracted" }),
	);
	return { user, dialog };
}

describe("What we extracted, on the resumes page", () => {
	it("shows the skills, jobs and degrees read from the resume", async () => {
		const { requests } = mockProfile({
			state: "complete",
			profile: PROFILE_DTO,
		});

		const { dialog } = await openDetails();

		const skills = await dialog.findByRole("list", {
			name: "Extracted skills",
		});
		expect(within(skills).getAllByRole("listitem")).toHaveLength(3);
		expect(dialog.getByText("cv-2026.pdf")).toBeVisible();
		expect(dialog.getByText("Experience · 3.5 years in total")).toBeVisible();
		expect(dialog.getByText("Frontend Engineer")).toBeVisible();
		expect(dialog.getByText("Acme · Jun 2023 – Present")).toBeVisible();
		expect(
			dialog.getByText("Bachelor's degree, Computer Science"),
		).toBeVisible();
		expect(dialog.getByText("Riverside University")).toBeVisible();
		// Candidates never see a score.
		expect(dialog.queryByText(/% match|Overall match/)).toBeNull();
		expect(requests).toEqual([resume.id]);
	});

	it("waits while the resume is read, then shows the details", async () => {
		const { status } = mockProfile({ state: "in_progress", profile: null });

		const { dialog } = await openDetails();
		expect(await dialog.findByText(/We're reading this resume/)).toBeVisible();

		status.current = { state: "complete", profile: PROFILE_DTO };

		expect(await dialog.findByText("Frontend Engineer")).toBeVisible();
	});

	it("explains when the resume could not be read", async () => {
		mockProfile({ state: "failed", profile: null });

		const { dialog } = await openDetails();

		expect(
			await dialog.findByText(/couldn't read the details of this resume/),
		).toBeVisible();
	});

	it("says when nothing was recognised", async () => {
		mockProfile({
			state: "complete",
			profile: {
				...PROFILE_DTO,
				skills: [],
				experiences: [],
				education: [],
				highest_education: null,
				total_experience_years: 0,
			},
		});

		const { dialog } = await openDetails();

		expect(await dialog.findByText("No skills recognised.")).toBeVisible();
		expect(
			dialog.getByText("No dated work experience recognised."),
		).toBeVisible();
		expect(dialog.getByText("No degrees recognised.")).toBeVisible();
	});

	it("closes", async () => {
		mockProfile({ state: "complete", profile: PROFILE_DTO });
		const { user, dialog } = await openDetails();

		await user.click(dialog.getByRole("button", { name: "Close" }));

		await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	});
});
