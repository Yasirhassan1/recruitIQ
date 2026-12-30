import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { PATHS } from "../../app/paths";
import { mockEmptyDashboards } from "../../features/dashboard/test/dashboardFixtures";
import { tokenStorage } from "../../lib/tokenStorage";
import { signInAs } from "../../test/authFixtures";
import { renderRoute } from "../../test/renderWithProviders";
import { getInitials } from "./UserMenu";

async function renderSignedIn(role: "candidate" | "recruiter" = "recruiter") {
	const account = signInAs(role, {
		full_name: "Jane van Doe",
		email: "jane.vandoe@example.com",
	});
	const result = renderRoute(
		role === "recruiter" ? PATHS.recruiterHome : PATHS.candidateHome,
	);
	await screen.findByRole("heading", { name: "Welcome back, Jane" });
	return { ...result, account };
}

describe("AppShell", () => {
	beforeEach(() => mockEmptyDashboards());

	it("shows the user's initials and details in the account menu", async () => {
		const { user } = await renderSignedIn("recruiter");
		const menuButton = screen.getByRole("button", { name: "Account menu" });
		expect(menuButton).toHaveTextContent("JD");

		await user.click(menuButton);

		const menu = await screen.findByRole("menu");
		expect(menuButton).toHaveAttribute("aria-expanded", "true");
		expect(
			within(menu.parentElement ?? menu).getByText("Jane van Doe"),
		).toBeInTheDocument();
		expect(screen.getByText("jane.vandoe@example.com")).toBeInTheDocument();
		expect(screen.getByText("Recruiter")).toBeInTheDocument();
	});

	it.each([
		["recruiter", PATHS.recruiterSettings],
		["candidate", PATHS.candidateSettings],
	] as const)(
		"opens the %s's settings from the account menu",
		async (role, settingsPath) => {
			const { user, router } = await renderSignedIn(role);

			await user.click(screen.getByRole("button", { name: "Account menu" }));
			await user.click(
				await screen.findByRole("menuitem", { name: "Settings" }),
			);

			expect(
				await screen.findByRole("heading", { level: 1, name: "Settings" }),
			).toBeInTheDocument();
			expect(router.state.location.pathname).toBe(settingsPath);
			expect(screen.queryByRole("menu")).not.toBeInTheDocument();
		},
	);

	it("links a candidate to their profile from the navigation", async () => {
		const { user } = await renderSignedIn("candidate");

		await user.click(screen.getByRole("button", { name: "Open navigation" }));

		const nav = await screen.findByRole("navigation", {
			name: "Main navigation",
		});
		expect(within(nav).getByRole("link", { name: "Profile" })).toHaveAttribute(
			"href",
			PATHS.candidateProfile,
		);
	});

	it("signs out from the account menu", async () => {
		const { user, router } = await renderSignedIn();

		await user.click(screen.getByRole("button", { name: "Account menu" }));
		await user.click(await screen.findByRole("menuitem", { name: "Sign out" }));

		expect(
			await screen.findByRole("heading", { level: 1, name: "Sign in" }),
		).toBeInTheDocument();
		expect(router.state.location.pathname).toBe(PATHS.login);
		expect(tokenStorage.get()).toBeNull();
	});

	it("opens the navigation drawer on small screens and marks the current page", async () => {
		const { user } = await renderSignedIn("candidate");
		expect(
			screen.queryByRole("navigation", { name: "Main navigation" }),
		).toBeNull();

		await user.click(screen.getByRole("button", { name: "Open navigation" }));

		const nav = await screen.findByRole("navigation", {
			name: "Main navigation",
		});
		const dashboardLink = within(nav).getByRole("link", { name: "Dashboard" });
		expect(dashboardLink).toHaveAttribute("href", PATHS.candidateHome);
		expect(dashboardLink).toHaveAttribute("aria-current", "page");
	});

	it("keeps Jobs marked on pages below it, but Dashboard only on its own page", async () => {
		signInAs("recruiter");
		const { user } = renderRoute(PATHS.newJob);
		await screen.findByRole("heading", { level: 1, name: "New job" });

		await user.click(screen.getByRole("button", { name: "Open navigation" }));

		const nav = await screen.findByRole("navigation", {
			name: "Main navigation",
		});
		expect(within(nav).getByRole("link", { name: "Jobs" })).toHaveAttribute(
			"aria-current",
			"page",
		);
		expect(
			within(nav).getByRole("link", { name: "Dashboard" }),
		).not.toHaveAttribute("aria-current");
	});

	it("shows only the signed-in role's navigation", async () => {
		const { user } = await renderSignedIn("recruiter");

		await user.click(screen.getByRole("button", { name: "Open navigation" }));

		const nav = await screen.findByRole("navigation", {
			name: "Main navigation",
		});
		const hrefs = within(nav)
			.getAllByRole("link")
			.map((link) => link.getAttribute("href"));
		expect(hrefs.every((href) => href?.startsWith(PATHS.recruiterHome))).toBe(
			true,
		);
	});
});

describe("getInitials", () => {
	it.each([
		["Jane Doe", "JD"],
		["Jane van Doe", "JD"],
		["  madonna  ", "M"],
		["", ""],
	])("%j -> %j", (name, initials) => {
		expect(getInitials(name)).toBe(initials);
	});
});
