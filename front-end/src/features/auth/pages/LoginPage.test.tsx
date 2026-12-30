import { screen, within } from "@testing-library/react";
import { delay, HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { PATHS } from "../../../app/paths";
import { tokenStorage } from "../../../lib/tokenStorage";
import {
	apiError,
	makeUserDto,
	mockAuthApi,
	TEST_PASSWORD,
	TEST_TOKEN,
} from "../../../test/authFixtures";
import { renderRoute } from "../../../test/renderWithProviders";
import { apiUrl, server } from "../../../test/server";
import { mockEmptyDashboards } from "../../dashboard/test/dashboardFixtures";

function fields() {
	return {
		email: screen.getByLabelText(/email/i),
		password: screen.getByLabelText(/^password/i),
		submit: screen.getByRole("button", { name: "Sign in" }),
	};
}

describe("LoginPage", () => {
	beforeEach(() => mockEmptyDashboards());

	it("shows validation errors without calling the API", async () => {
		const { user } = renderRoute(PATHS.login);

		await user.click(fields().submit);

		expect(await screen.findByText("Email is required")).toBeInTheDocument();
		expect(screen.getByText("Password is required")).toBeInTheDocument();
	});

	it("rejects a malformed email", async () => {
		const { user } = renderRoute(PATHS.login);

		await user.type(fields().email, "not-an-email");
		await user.type(fields().password, "whatever");
		await user.click(fields().submit);

		expect(
			await screen.findByText("Enter a valid email address"),
		).toBeInTheDocument();
	});

	it("signs a recruiter in and lands on the recruiter dashboard", async () => {
		mockAuthApi(
			makeUserDto({ role: "recruiter", full_name: "Rita Recruiter" }),
		);
		const { user, router } = renderRoute(PATHS.login);

		await user.type(fields().email, "jane@example.com");
		await user.type(fields().password, TEST_PASSWORD);
		await user.click(fields().submit);

		expect(
			await screen.findByRole("heading", { name: "Welcome back, Rita" }),
		).toBeInTheDocument();
		expect(router.state.location.pathname).toBe(PATHS.recruiterHome);
		expect(tokenStorage.get()).toBe(TEST_TOKEN);
	});

	it("signs a candidate in and lands on the candidate dashboard", async () => {
		mockAuthApi(makeUserDto({ role: "candidate" }));
		const { user, router } = renderRoute(PATHS.login);

		await user.type(fields().email, "jane@example.com");
		await user.type(fields().password, TEST_PASSWORD);
		await user.click(fields().submit);

		await screen.findByRole("heading", { name: "Welcome back, Jane" });
		expect(router.state.location.pathname).toBe(PATHS.candidateHome);
	});

	it("shows the API error for wrong credentials and stays signed out", async () => {
		mockAuthApi();
		const { user, router } = renderRoute(PATHS.login);

		await user.type(fields().email, "jane@example.com");
		await user.type(fields().password, "Wr0ngPassword");
		await user.click(fields().submit);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Incorrect email or password",
		);
		expect(router.state.location.pathname).toBe(PATHS.login);
		expect(tokenStorage.get()).toBeNull();
	});

	it("shows a deactivated-account message", async () => {
		server.use(
			http.post(apiUrl("/auth/login"), () =>
				apiError(403, "permission_denied", "This account has been deactivated"),
			),
		);
		const { user } = renderRoute(PATHS.login);

		await user.type(fields().email, "jane@example.com");
		await user.type(fields().password, TEST_PASSWORD);
		await user.click(fields().submit);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"This account has been deactivated",
		);
	});

	it("shows a connection message when the server is unreachable", async () => {
		server.use(http.post(apiUrl("/auth/login"), () => HttpResponse.error()));
		const { user } = renderRoute(PATHS.login);

		await user.type(fields().email, "jane@example.com");
		await user.type(fields().password, TEST_PASSWORD);
		await user.click(fields().submit);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"Unable to reach the server",
		);
	});

	it("does not keep the token if loading the profile fails after login", async () => {
		server.use(
			http.post(apiUrl("/auth/login"), () =>
				HttpResponse.json({
					access_token: TEST_TOKEN,
					token_type: "bearer",
					expires_in: 3600,
				}),
			),
			http.get(apiUrl("/users/me"), () =>
				apiError(500, "internal_error", "An unexpected error occurred"),
			),
		);
		const { user } = renderRoute(PATHS.login);

		await user.type(fields().email, "jane@example.com");
		await user.type(fields().password, TEST_PASSWORD);
		await user.click(fields().submit);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"An unexpected error occurred",
		);
		expect(tokenStorage.get()).toBeNull();
	});

	it("disables the button while signing in", async () => {
		server.use(
			http.post(apiUrl("/auth/login"), async () => {
				await delay("infinite");
				return HttpResponse.json({});
			}),
		);
		const { user } = renderRoute(PATHS.login);

		await user.type(fields().email, "jane@example.com");
		await user.type(fields().password, TEST_PASSWORD);
		await user.click(fields().submit);

		expect(
			await screen.findByRole("button", { name: /sign in/i }),
		).toBeDisabled();
	});

	it("toggles password visibility", async () => {
		const { user } = renderRoute(PATHS.login);
		const { password } = fields();
		expect(password).toHaveAttribute("type", "password");

		await user.click(screen.getByRole("button", { name: "Show password" }));
		expect(password).toHaveAttribute("type", "text");

		await user.click(screen.getByRole("button", { name: "Hide password" }));
		expect(password).toHaveAttribute("type", "password");
	});

	it("links to registration", async () => {
		const { user, router } = renderRoute(PATHS.login);
		const footer = screen.getByText(/new to recruitiq/i);

		await user.click(
			within(footer).getByRole("link", { name: "Create an account" }),
		);

		expect(router.state.location.pathname).toBe(PATHS.register);
	});
});
