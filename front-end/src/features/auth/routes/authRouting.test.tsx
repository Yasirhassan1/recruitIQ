import { screen } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { PATHS } from "../../../app/paths";
import { tokenStorage } from "../../../lib/tokenStorage";
import {
	apiError,
	makeUserDto,
	mockAuthApi,
	signInAs,
	TEST_PASSWORD,
	TEST_TOKEN,
} from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { apiUrl, server } from "../../../test/server";
import { mockEmptyDashboards } from "../../dashboard/test/dashboardFixtures";
import { SESSION_ERROR_MESSAGE } from "./ProtectedRoute";

async function expectSignInPage() {
	expect(
		await screen.findByRole("heading", { level: 1, name: "Sign in" }),
	).toBeInTheDocument();
}

describe("route protection", () => {
	beforeEach(() => mockEmptyDashboards());

	it("shows signed-out visitors the landing page at /", async () => {
		const { router } = renderRoute(PATHS.home);

		expect(
			await screen.findByRole("heading", {
				level: 1,
				name: /hire on evidence/i,
			}),
		).toBeInTheDocument();
		expect(router.state.location.pathname).toBe(PATHS.home);
	});

	it.each([PATHS.recruiterHome, PATHS.candidateHome])(
		"redirects a signed-out visitor from %s to sign in",
		async (path) => {
			const { router } = renderRoute(path);

			await expectSignInPage();
			expect(router.state.location.pathname).toBe(PATHS.login);
		},
	);

	it("returns the user to the page they asked for after signing in", async () => {
		mockAuthApi(makeUserDto({ role: "candidate" }));
		const { router, user } = renderRoute(`${PATHS.candidateHome}?tab=profile`);
		await expectSignInPage();

		await user.type(screen.getByLabelText(/email/i), "jane@example.com");
		await user.type(screen.getByLabelText(/^password/i), TEST_PASSWORD);
		await user.click(screen.getByRole("button", { name: "Sign in" }));

		await screen.findByRole("heading", { name: "Welcome back, Jane" });
		expect(router.state.location.pathname).toBe(PATHS.candidateHome);
		expect(router.state.location.search).toBe("?tab=profile");
	});

	it.each(["//evil.example/phish", "https://evil.example"])(
		"ignores an unsafe return address (%s) after sign-in",
		async (from) => {
			signInAs("candidate");
			const { router } = renderRoute({
				pathname: PATHS.login,
				state: { from },
			});

			await screen.findByRole("heading", { name: "Welcome back, Jane" });
			expect(router.state.location.pathname).toBe(PATHS.candidateHome);
		},
	);

	it("honours a safe return address after sign-in", async () => {
		signInAs("candidate");
		const { router } = renderRoute({
			pathname: PATHS.login,
			state: { from: `${PATHS.candidateHome}?tab=profile` },
		});

		await screen.findByRole("heading", { name: "Welcome back, Jane" });
		expect(router.state.location.search).toBe("?tab=profile");
	});

	it("restores a stored session on load", async () => {
		signInAs("recruiter");
		const { router } = renderRoute(PATHS.recruiterHome);

		expect(screen.getByRole("status")).toBeInTheDocument();
		await screen.findByRole("heading", { name: "Welcome back, Jane" });
		expect(router.state.location.pathname).toBe(PATHS.recruiterHome);
	});

	it("sends / to the signed-in user's portal", async () => {
		signInAs("recruiter");
		const { router } = renderRoute(PATHS.home);

		await screen.findByRole("heading", { name: "Welcome back, Jane" });
		expect(router.state.location.pathname).toBe(PATHS.recruiterHome);
	});

	it("keeps a candidate out of the recruiter portal", async () => {
		signInAs("candidate");
		const { router } = renderRoute(PATHS.recruiterHome);

		await screen.findByRole("heading", { name: "Welcome back, Jane" });
		expect(router.state.location.pathname).toBe(PATHS.candidateHome);
	});

	it("keeps a recruiter out of the candidate portal", async () => {
		signInAs("recruiter");
		const { router } = renderRoute(PATHS.candidateHome);

		await screen.findByRole("heading", { name: "Welcome back, Jane" });
		expect(router.state.location.pathname).toBe(PATHS.recruiterHome);
	});

	it.each([PATHS.login, PATHS.register])(
		"sends a signed-in user away from %s",
		async (path) => {
			signInAs("candidate");
			const { router } = renderRoute(path);

			await screen.findByRole("heading", { name: "Welcome back, Jane" });
			expect(router.state.location.pathname).toBe(PATHS.candidateHome);
		},
	);

	it("signs out and clears an expired or revoked stored token", async () => {
		tokenStorage.set(TEST_TOKEN);
		server.use(
			http.get(apiUrl("/users/me"), () =>
				apiError(401, "not_authenticated", "Could not validate credentials"),
			),
		);
		const { router } = renderRoute(PATHS.candidateHome);

		await expectSignInPage();
		expect(router.state.location.pathname).toBe(PATHS.login);
		expect(tokenStorage.get()).toBeNull();
	});

	it("offers a retry when the session cannot be loaded, keeping the token", async () => {
		tokenStorage.set(TEST_TOKEN);
		let attempts = 0;
		server.use(
			http.get(apiUrl("/users/me"), () => {
				attempts += 1;
				return attempts === 1
					? apiError(503, "http_error", "Service Unavailable")
					: HttpResponse.json(makeUserDto());
			}),
		);
		const { user } = renderRoute(PATHS.candidateHome);

		expect(await screen.findByText(SESSION_ERROR_MESSAGE)).toBeInTheDocument();
		expect(tokenStorage.get()).toBe(TEST_TOKEN);

		await user.click(screen.getByRole("button", { name: "Try again" }));

		await screen.findByRole("heading", { name: "Welcome back, Jane" });
		expect(attempts).toBe(2);
	});

	it("shows a 404 page for unknown routes", async () => {
		renderRoute("/does-not-exist");

		expect(
			await screen.findByRole("heading", { name: "Page not found" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "Go to dashboard" }),
		).toHaveAttribute("href", PATHS.home);
	});
});
