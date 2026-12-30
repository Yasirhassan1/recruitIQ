import { screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { PATHS, registerPath } from "../../../app/paths";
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

type FormInput = {
	fullName?: string;
	email?: string;
	password?: string;
	confirmPassword?: string;
};

async function fillForm(user: UserEvent, input: FormInput = {}) {
	const values = {
		fullName: "Jane Doe",
		email: "jane@example.com",
		password: TEST_PASSWORD,
		confirmPassword: TEST_PASSWORD,
		...input,
	};
	if (values.fullName)
		await user.type(screen.getByLabelText(/full name/i), values.fullName);
	if (values.email)
		await user.type(screen.getByLabelText(/email/i), values.email);
	if (values.password)
		await user.type(screen.getByLabelText(/^password/i), values.password);
	if (values.confirmPassword) {
		await user.type(
			screen.getByLabelText(/confirm password/i),
			values.confirmPassword,
		);
	}
}

function submit(user: UserEvent) {
	return user.click(screen.getByRole("button", { name: "Create account" }));
}

/** Captures the registration request body and returns a created user. */
function mockRegister(role: "candidate" | "recruiter" = "candidate") {
	const requests: unknown[] = [];
	mockAuthApi(makeUserDto({ role }));
	server.use(
		http.post(apiUrl("/auth/register"), async ({ request }) => {
			requests.push(await request.json());
			return HttpResponse.json(makeUserDto({ role }), { status: 201 });
		}),
	);
	return requests;
}

function expectSelectedRole(role: "candidate" | "recruiter") {
	const other = role === "candidate" ? "recruiter" : "candidate";
	expect(
		screen.getByRole("button", { name: new RegExp(role, "i") }),
	).toHaveAttribute("aria-pressed", "true");
	expect(
		screen.getByRole("button", { name: new RegExp(other, "i") }),
	).toHaveAttribute("aria-pressed", "false");
}

describe("RegisterPage", () => {
	beforeEach(() => mockEmptyDashboards());

	it.each(["candidate", "recruiter"] as const)(
		"preselects the %s account type from the link",
		(role) => {
			renderRoute(registerPath(role));

			expectSelectedRole(role);
		},
	);

	it("ignores an unknown account type in the link", () => {
		renderRoute(`${PATHS.register}?role=admin`);

		expectSelectedRole("candidate");
	});

	it("registers the preselected recruiter account type", async () => {
		const requests = mockRegister("recruiter");
		const { user } = renderRoute(registerPath("recruiter"));

		await fillForm(user);
		await submit(user);

		await screen.findByRole("heading", { name: "Welcome back, Jane" });
		expect(requests[0]).toMatchObject({ role: "recruiter" });
	});

	it("defaults to a candidate account", () => {
		renderRoute(PATHS.register);

		expect(screen.getByRole("button", { name: /candidate/i })).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		expect(screen.getByRole("button", { name: /recruiter/i })).toHaveAttribute(
			"aria-pressed",
			"false",
		);
	});

	it("shows validation errors without calling the API", async () => {
		const { user } = renderRoute(PATHS.register);

		await submit(user);

		expect(
			await screen.findByText("Full name is required"),
		).toBeInTheDocument();
		expect(screen.getByText("Email is required")).toBeInTheDocument();
		expect(
			screen.getByText("Password must be at least 8 characters"),
		).toBeInTheDocument();
		expect(screen.getByText("Confirm your password")).toBeInTheDocument();
	});

	it("enforces password strength and matching confirmation", async () => {
		const { user } = renderRoute(PATHS.register);

		await fillForm(user, {
			password: "onlyletters",
			confirmPassword: "different1",
		});
		await submit(user);

		expect(
			await screen.findByText("Password must contain at least one number"),
		).toBeInTheDocument();
		expect(screen.getByText("Passwords do not match")).toBeInTheDocument();
	});

	it("registers a recruiter, signs them in and opens the recruiter portal", async () => {
		const requests = mockRegister("recruiter");
		const { user, router } = renderRoute(PATHS.register);

		await user.click(screen.getByRole("button", { name: /recruiter/i }));
		await fillForm(user);
		await submit(user);

		await screen.findByRole("heading", { name: "Welcome back, Jane" });
		expect(router.state.location.pathname).toBe(PATHS.recruiterHome);
		expect(tokenStorage.get()).toBe(TEST_TOKEN);
		expect(requests).toEqual([
			{
				email: "jane@example.com",
				password: TEST_PASSWORD,
				full_name: "Jane Doe",
				role: "recruiter",
			},
		]);
	});

	it("never sends the confirmation password to the API", async () => {
		const requests = mockRegister();
		const { user } = renderRoute(PATHS.register);

		await fillForm(user);
		await submit(user);

		await screen.findByRole("heading", { name: "Welcome back, Jane" });
		expect(requests[0]).not.toHaveProperty("confirmPassword");
		expect(requests[0]).not.toHaveProperty("confirm_password");
	});

	it("shows a taken email on the email field", async () => {
		server.use(
			http.post(apiUrl("/auth/register"), () =>
				apiError(409, "conflict", "An account with this email already exists"),
			),
		);
		const { user } = renderRoute(PATHS.register);

		await fillForm(user);
		await submit(user);

		const email = screen.getByLabelText(/email/i);
		expect(
			await screen.findByText("An account with this email already exists"),
		).toBeInTheDocument();
		expect(email).toHaveAttribute("aria-invalid", "true");
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});

	it("maps server validation errors onto the matching fields", async () => {
		server.use(
			http.post(apiUrl("/auth/register"), () =>
				apiError(422, "validation_error", "Request validation failed", [
					{ field: "body.full_name", message: "Name rejected by server" },
				]),
			),
		);
		const { user } = renderRoute(PATHS.register);

		await fillForm(user);
		await submit(user);

		expect(
			await screen.findByText("Name rejected by server"),
		).toBeInTheDocument();
		expect(screen.getByLabelText(/full name/i)).toHaveAttribute(
			"aria-invalid",
			"true",
		);
	});

	it("shows unexpected errors in an alert", async () => {
		server.use(
			http.post(apiUrl("/auth/register"), () =>
				apiError(500, "internal_error", "An unexpected error occurred"),
			),
		);
		const { user } = renderRoute(PATHS.register);

		await fillForm(user);
		await submit(user);

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"An unexpected error occurred",
		);
	});
});
