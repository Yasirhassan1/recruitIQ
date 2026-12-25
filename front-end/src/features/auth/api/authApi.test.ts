import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";
import { makeUserDto, TEST_TOKEN } from "../../../test/authFixtures";
import { apiUrl, server } from "../../../test/server";
import { authApi, toUser } from "./authApi";

describe("toUser", () => {
	it("converts the API's snake_case user", () => {
		expect(toUser(makeUserDto({ role: "recruiter" }))).toEqual({
			id: "6f1c2a7e-3a7b-4c1e-9a52-0d6b1f3e8c11",
			email: "jane@example.com",
			fullName: "Jane Doe",
			role: "recruiter",
			isActive: true,
			createdAt: "2026-12-24T10:00:00Z",
		});
	});
});

describe("authApi", () => {
	it("logs in with a form-encoded OAuth2 password request", async () => {
		let contentType: string | null = null;
		let body = "";
		server.use(
			http.post(apiUrl("/auth/login"), async ({ request }) => {
				contentType = request.headers.get("Content-Type");
				body = await request.text();
				return HttpResponse.json({
					access_token: TEST_TOKEN,
					token_type: "bearer",
					expires_in: 3600,
				});
			}),
		);

		const token = await authApi.login({
			email: "jane@example.com",
			password: "p@ss&1",
		});

		expect(token.access_token).toBe(TEST_TOKEN);
		expect(contentType).toContain("application/x-www-form-urlencoded");
		expect(Object.fromEntries(new URLSearchParams(body))).toEqual({
			username: "jane@example.com",
			password: "p@ss&1",
		});
	});

	it("registers with snake_case fields and returns a User", async () => {
		let sent: unknown;
		server.use(
			http.post(apiUrl("/auth/register"), async ({ request }) => {
				sent = await request.json();
				return HttpResponse.json(makeUserDto(), { status: 201 });
			}),
		);

		const user = await authApi.register({
			email: "jane@example.com",
			password: "Str0ngPassw0rd",
			fullName: "Jane Doe",
			role: "candidate",
		});

		expect(sent).toEqual({
			email: "jane@example.com",
			password: "Str0ngPassw0rd",
			full_name: "Jane Doe",
			role: "candidate",
		});
		expect(user.fullName).toBe("Jane Doe");
	});

	it("loads the current user", async () => {
		server.use(
			http.get(apiUrl("/users/me"), () => HttpResponse.json(makeUserDto())),
		);

		expect((await authApi.getCurrentUser()).email).toBe("jane@example.com");
	});
});
