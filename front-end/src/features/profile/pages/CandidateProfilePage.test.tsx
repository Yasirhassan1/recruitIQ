import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PATHS } from "../../../app/paths";
import { apiError, signInAs } from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { mockEmptyDashboards } from "../../dashboard/test/dashboardFixtures";
import {
	EMPTY_PROFILE_DTO,
	FILLED_PROFILE_DTO,
	mockCandidateProfileApi,
} from "../test/profileFixtures";

function renderPage() {
	signInAs("candidate");
	return renderRoute(PATHS.candidateProfile);
}

async function form() {
	await screen.findByRole("heading", { level: 1, name: "Profile" });
	await screen.findByRole("textbox", { name: "Headline" });
	return {
		headline: screen.getByRole("textbox", { name: "Headline" }),
		location: screen.getByRole("textbox", { name: "Location" }),
		phone: screen.getByRole("textbox", { name: "Phone" }),
		linkedin: screen.getByRole("textbox", { name: "LinkedIn" }),
		website: screen.getByRole("textbox", { name: "Website or portfolio" }),
		save: screen.getByRole("button", { name: "Save profile" }),
	};
}

describe("CandidateProfilePage", () => {
	it("shows the saved profile, with Save disabled until something changes", async () => {
		mockCandidateProfileApi({ profile: FILLED_PROFILE_DTO });
		renderPage();
		const fields = await form();

		expect(fields.headline).toHaveValue("Frontend engineer");
		expect(fields.location).toHaveValue("Skardu, Pakistan");
		expect(fields.phone).toHaveValue("+92 300 1234567");
		expect(fields.linkedin).toHaveValue("https://www.linkedin.com/in/cara-lee");
		expect(fields.website).toHaveValue("https://cara.dev");
		expect(fields.save).toBeDisabled();
	});

	it("saves the profile and shows the values as the server stored them", async () => {
		const requests = mockCandidateProfileApi({ profile: EMPTY_PROFILE_DTO });
		const { user } = renderPage();
		const fields = await form();

		await user.type(fields.headline, "  Data analyst ");
		await user.type(fields.website, "cara.dev");
		await user.click(fields.save);

		expect(await screen.findByText("Profile saved")).toBeVisible();
		expect(requests.saved).toEqual([
			{
				headline: "Data analyst",
				location: null,
				phone: null,
				linkedin_url: null,
				website_url: "cara.dev",
			},
		]);
		await waitFor(() => expect(fields.website).toHaveValue("https://cara.dev"));
		expect(fields.headline).toHaveValue("Data analyst");
		expect(fields.save).toBeDisabled();
	});

	it("clears a field by saving it empty", async () => {
		const requests = mockCandidateProfileApi({ profile: FILLED_PROFILE_DTO });
		const { user } = renderPage();
		const fields = await form();

		await user.clear(fields.phone);
		await user.click(fields.save);

		await screen.findByText("Profile saved");
		expect(requests.saved[0]?.phone).toBeNull();
		expect(requests.saved[0]?.headline).toBe("Frontend engineer");
	});

	it("checks the fields before sending anything", async () => {
		const requests = mockCandidateProfileApi();
		const { user } = renderPage();
		const fields = await form();

		await user.type(fields.phone, "123");
		await user.type(fields.linkedin, "https://cara.dev");
		await user.type(fields.website, "not a site");
		await user.click(fields.save);

		expect(
			await screen.findByText(
				"Enter a phone number of 7 to 15 digits, optionally starting with +",
			),
		).toBeVisible();
		expect(screen.getByText("Enter a linkedin.com address")).toBeVisible();
		expect(screen.getByText("Enter a valid web address")).toBeVisible();
		expect(fields.phone).toHaveAttribute("aria-invalid", "true");
		expect(requests.saved).toHaveLength(0);
	});

	it("shows the server's field errors beside the fields", async () => {
		mockCandidateProfileApi({
			save: () =>
				apiError(422, "validation_error", "Invalid request", [
					{ field: "body.website_url", message: "Enter a valid web address" },
				]),
		});
		const { user } = renderPage();
		const fields = await form();

		await user.type(fields.website, "cara.dev");
		await user.click(fields.save);

		await waitFor(() =>
			expect(fields.website).toHaveAttribute("aria-invalid", "true"),
		);
		expect(screen.getByText("Enter a valid web address")).toBeVisible();
		expect(screen.queryByText("Profile saved")).not.toBeInTheDocument();
	});

	it("reports a failed save", async () => {
		mockCandidateProfileApi({
			save: () => apiError(500, "internal_error", "Something went wrong"),
		});
		const { user } = renderPage();
		const fields = await form();

		await user.type(fields.headline, "Engineer");
		await user.click(fields.save);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Something went wrong",
		);
		expect(fields.headline).toHaveValue("Engineer");
	});

	it("lets the candidate retry when the profile fails to load", async () => {
		mockCandidateProfileApi({ profile: null });
		const { user } = renderPage();

		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent("Something went wrong");
		mockCandidateProfileApi({ profile: FILLED_PROFILE_DTO });
		await user.click(within(alert).getByRole("button", { name: "Retry" }));

		expect((await form()).headline).toHaveValue("Frontend engineer");
	});

	it("sends a recruiter to their own portal", async () => {
		mockEmptyDashboards();
		signInAs("recruiter");
		const { router } = renderRoute(PATHS.candidateProfile);

		await screen.findByRole("heading", { name: "Welcome back, Jane" });
		expect(router.state.location.pathname).toBe(PATHS.recruiterHome);
	});
});
