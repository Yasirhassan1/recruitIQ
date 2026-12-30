import { screen, waitFor, within } from "@testing-library/react";
import { http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { PATHS } from "../../../app/paths";
import { tokenStorage } from "../../../lib/tokenStorage";
import {
	apiError,
	signInAs,
	TEST_PASSWORD,
	TEST_TOKEN,
} from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { apiUrl, server } from "../../../test/server";
import { mockEmptyDashboards } from "../../dashboard/test/dashboardFixtures";
import { mockAccountApi, NEW_ACCESS_TOKEN } from "../test/accountFixtures";

const NEW_PASSWORD = "N3w-password";

async function renderSettings(role: "candidate" | "recruiter" = "candidate") {
	const account = signInAs(role);
	const requests = mockAccountApi(account);
	const result = renderRoute(
		role === "candidate" ? PATHS.candidateSettings : PATHS.recruiterSettings,
	);
	await screen.findByRole("heading", { level: 1, name: "Settings" });
	return { ...result, requests };
}

function section(name: string) {
	return within(screen.getByRole("region", { name }));
}

function passwordFields() {
	const password = section("Password");
	return {
		current: password.getByLabelText("Current password"),
		next: password.getByLabelText("New password"),
		confirm: password.getByLabelText("Confirm new password"),
		submit: password.getByRole("button", { name: "Change password" }),
	};
}

describe("AccountSettingsPage", () => {
	beforeEach(() => mockEmptyDashboards());

	it.each(["candidate", "recruiter"] as const)(
		"is open to a %s, with the email shown read-only",
		async (role) => {
			await renderSettings(role);

			const account = section("Account");
			expect(account.getByRole("textbox", { name: "Full name" })).toHaveValue(
				"Jane Doe",
			);
			const email = account.getByRole("textbox", { name: "Email" });
			expect(email).toHaveValue("jane@example.com");
			expect(email).toHaveAttribute("readonly");
			expect(account.getByRole("button", { name: "Save name" })).toBeDisabled();
		},
	);

	it("saves a new name and shows it in the account menu", async () => {
		const { user, requests } = await renderSettings();
		const name = section("Account").getByRole("textbox", { name: "Full name" });

		await user.clear(name);
		await user.type(name, "  Cara Lee ");
		await user.click(
			section("Account").getByRole("button", { name: "Save name" }),
		);

		expect(await screen.findByText("Name saved")).toBeVisible();
		expect(requests.names).toEqual([{ full_name: "Cara Lee" }]);
		expect(
			screen.getByRole("button", { name: "Account menu" }),
		).toHaveTextContent("CL");
		expect(name).toHaveValue("Cara Lee");
		expect(
			section("Account").getByRole("button", { name: "Save name" }),
		).toBeDisabled();
	});

	it("requires a name", async () => {
		const { user, requests } = await renderSettings();
		const name = section("Account").getByRole("textbox", { name: "Full name" });

		await user.clear(name);
		await user.click(
			section("Account").getByRole("button", { name: "Save name" }),
		);

		expect(await screen.findByText("Full name is required")).toBeVisible();
		expect(requests.names).toHaveLength(0);
	});

	it("reports a failed name save", async () => {
		const { user } = await renderSettings();
		server.use(
			http.patch(apiUrl("/users/me"), () =>
				apiError(500, "internal_error", "Something went wrong"),
			),
		);
		const name = section("Account").getByRole("textbox", { name: "Full name" });

		await user.type(name, "x");
		await user.click(
			section("Account").getByRole("button", { name: "Save name" }),
		);

		expect(await section("Account").findByRole("alert")).toHaveTextContent(
			"Something went wrong",
		);
	});

	it("changes the password, keeps this session with the new token and clears the form", async () => {
		const { user, requests, router } = await renderSettings();
		const fields = passwordFields();

		await user.type(fields.current, TEST_PASSWORD);
		await user.type(fields.next, NEW_PASSWORD);
		await user.type(fields.confirm, NEW_PASSWORD);
		await user.click(fields.submit);

		expect(
			await screen.findByText(
				"Password changed. You've been signed out on other devices.",
			),
		).toBeVisible();
		expect(requests.passwords).toEqual([
			{ current_password: TEST_PASSWORD, new_password: NEW_PASSWORD },
		]);
		expect(tokenStorage.get()).toBe(NEW_ACCESS_TOKEN);
		expect(router.state.location.pathname).toBe(PATHS.candidateSettings);
		for (const field of [fields.current, fields.next, fields.confirm]) {
			expect(field).toHaveValue("");
		}
	});

	it("marks the current password when it is wrong, and keeps the old token", async () => {
		const { user } = await renderSettings();
		const fields = passwordFields();

		await user.type(fields.current, "Wr0ng-password");
		await user.type(fields.next, NEW_PASSWORD);
		await user.type(fields.confirm, NEW_PASSWORD);
		await user.click(fields.submit);

		expect(
			await screen.findByText("Your current password is incorrect"),
		).toBeVisible();
		await waitFor(() =>
			expect(fields.current).toHaveAttribute("aria-invalid", "true"),
		);
		expect(fields.current).toHaveFocus();
		expect(section("Password").queryByRole("alert")).not.toBeInTheDocument();
		expect(tokenStorage.get()).toBe(TEST_TOKEN);
	});

	it("checks the new password before sending it", async () => {
		const { user, requests } = await renderSettings();
		const fields = passwordFields();

		await user.type(fields.current, TEST_PASSWORD);
		await user.type(fields.next, TEST_PASSWORD);
		await user.type(fields.confirm, "Something-else1");
		await user.click(fields.submit);

		expect(
			await screen.findByText(
				"New password must be different from the current one",
			),
		).toBeVisible();
		expect(screen.getByText("Passwords do not match")).toBeVisible();
		expect(requests.passwords).toHaveLength(0);
	});

	it("reports a failed password change in an alert", async () => {
		const { user } = await renderSettings();
		server.use(
			http.post(apiUrl("/users/me/password"), () =>
				apiError(500, "internal_error", "Something went wrong"),
			),
		);
		const fields = passwordFields();

		await user.type(fields.current, TEST_PASSWORD);
		await user.type(fields.next, NEW_PASSWORD);
		await user.type(fields.confirm, NEW_PASSWORD);
		await user.click(fields.submit);

		expect(await section("Password").findByRole("alert")).toHaveTextContent(
			"Something went wrong",
		);
		expect(tokenStorage.get()).toBe(TEST_TOKEN);
	});
});
