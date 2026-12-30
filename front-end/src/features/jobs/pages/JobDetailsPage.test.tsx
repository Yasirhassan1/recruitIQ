import { screen, within } from "@testing-library/react";
import { http } from "msw";
import { describe, expect, it } from "vitest";
import { jobDetailsPath, PATHS } from "../../../app/paths";
import { formatDate } from "../../../lib/format/formatDate";
import { apiError, signInAs } from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { apiUrl, server } from "../../../test/server";
import { mockApplicationsApi } from "../../applications/test/applicationFixtures";
import { mockResumesApi } from "../../resumes/test/resumeFixtures";
import { makePublishedJobDto, mockJobBoardApi } from "../test/jobFixtures";

function renderDetails(jobId: string) {
	signInAs("candidate");
	return renderRoute(jobDetailsPath(jobId));
}

describe("JobDetailsPage", () => {
	it("shows the full job", async () => {
		const job = makePublishedJobDto({
			title: "Frontend Engineer",
			description:
				"First paragraph.\n\nSecond paragraph with <b>tags</b> kept as text.",
			location: "Skardu",
			workplace_type: "hybrid",
			employment_type: "internship",
			min_experience_years: 1,
			required_education: "bachelor",
			required_skills: ["React", "TypeScript", "CSS", "Testing", "Vite", "MUI"],
			published_at: "2026-12-03T10:00:00Z",
		});
		mockJobBoardApi([job]);
		mockApplicationsApi({ openJobs: [job] });
		mockResumesApi();
		renderDetails(job.id);

		expect(
			await screen.findByRole("heading", {
				level: 1,
				name: "Frontend Engineer",
			}),
		).toBeInTheDocument();
		expect(screen.getByText("Internship")).toBeInTheDocument();
		expect(screen.getByText("Hybrid · Skardu")).toBeInTheDocument();
		expect(screen.getByText("1+ year experience")).toBeInTheDocument();
		expect(screen.getByText("Bachelor's degree or higher")).toBeInTheDocument();
		expect(
			screen.getByText(`Posted ${formatDate("2026-12-03T10:00:00Z")}`),
		).toBeInTheDocument();
		// Every skill is listed here, unlike on the card.
		const skills = screen.getByRole("list", { name: "Required skills" });
		expect(within(skills).getAllByRole("listitem")).toHaveLength(6);
		// The description is text: line breaks kept, markup not interpreted.
		const description = screen.getByText(/First paragraph/);
		expect(description.textContent).toBe(job.description);
		expect(description.querySelector("b")).toBeNull();
	});

	it("leaves out the skills section, experience and education when there are none", async () => {
		const job = makePublishedJobDto({
			required_skills: [],
			min_experience_years: null,
		});
		mockJobBoardApi([job]);
		mockApplicationsApi({ openJobs: [job] });
		mockResumesApi();
		renderDetails(job.id);

		await screen.findByRole("heading", { level: 1, name: job.title });
		expect(screen.queryByRole("heading", { name: "Skills" })).toBeNull();
		expect(screen.queryByText(/experience/)).toBeNull();
		expect(screen.queryByText(/degree|Doctorate/)).toBeNull();
	});

	it("goes back to the job board", async () => {
		const job = makePublishedJobDto();
		mockJobBoardApi([job]);
		mockApplicationsApi({ openJobs: [job] });
		mockResumesApi();
		const { user, router } = renderDetails(job.id);
		await screen.findByRole("heading", { level: 1, name: job.title });

		await user.click(screen.getByRole("link", { name: "All jobs" }));

		expect(router.state.location.pathname).toBe(PATHS.jobBoard);
	});

	it("shows a skeleton while loading", async () => {
		server.use(
			http.get(apiUrl("/jobs/:jobId"), () => new Promise<never>(() => {})),
		);
		renderDetails("any-id");

		expect(await screen.findByLabelText("Loading job")).toHaveAttribute(
			"aria-busy",
			"true",
		);
	});

	it("explains that a closed or unknown job is unavailable", async () => {
		mockJobBoardApi([]);
		const { user, router } = renderDetails("gone");

		expect(
			await screen.findByRole("heading", {
				level: 1,
				name: "This job is no longer available",
			}),
		).toBeInTheDocument();
		await user.click(screen.getByRole("link", { name: "Browse open jobs" }));
		expect(router.state.location.pathname).toBe(PATHS.jobBoard);
	});

	it("offers a retry for other errors", async () => {
		const job = makePublishedJobDto();
		mockJobBoardApi([job]);
		mockApplicationsApi({ openJobs: [job] });
		mockResumesApi();
		server.use(
			http.get(
				apiUrl("/jobs/:jobId"),
				() => apiError(500, "internal_error", "Something went wrong"),
				{ once: true },
			),
		);
		const { user } = renderDetails(job.id);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Something went wrong",
		);
		await user.click(screen.getByRole("button", { name: "Retry" }));

		expect(
			await screen.findByRole("heading", { level: 1, name: job.title }),
		).toBeInTheDocument();
	});
});
