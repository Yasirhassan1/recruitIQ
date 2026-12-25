import { HttpResponse, http } from "msw";
import type { TokenResponseDto, UserDto } from "../features/auth/api/authApi";
import type { UserRole } from "../features/auth/types";
import { tokenStorage } from "../lib/tokenStorage";
import { apiUrl, server } from "./server";

export const TEST_TOKEN = "test-access-token";
export const TEST_PASSWORD = "Str0ngPassw0rd";

export function makeUserDto(overrides: Partial<UserDto> = {}): UserDto {
	return {
		id: "6f1c2a7e-3a7b-4c1e-9a52-0d6b1f3e8c11",
		email: "jane@example.com",
		full_name: "Jane Doe",
		role: "candidate",
		is_active: true,
		created_at: "2026-12-24T10:00:00Z",
		...overrides,
	};
}

export function apiError(
	status: number,
	code: string,
	message: string,
	details?: { field: string; message: string }[],
) {
	return HttpResponse.json(
		{ error: { code, message, ...(details ? { details } : {}) } },
		{ status },
	);
}

const tokenResponse: TokenResponseDto = {
	access_token: TEST_TOKEN,
	token_type: "bearer",
	expires_in: 3600,
};

/** GET /users/me returns this user only when the test token is sent. */
export function mockCurrentUser(user: UserDto) {
	server.use(
		http.get(apiUrl("/users/me"), ({ request }) => {
			if (request.headers.get("Authorization") !== `Bearer ${TEST_TOKEN}`) {
				return apiError(
					401,
					"not_authenticated",
					"Could not validate credentials",
				);
			}
			return HttpResponse.json(user);
		}),
	);
}

/** Login succeeds for `user.email` + TEST_PASSWORD, and /users/me returns the user. */
export function mockAuthApi(user: UserDto = makeUserDto()) {
	mockCurrentUser(user);
	server.use(
		http.post(apiUrl("/auth/login"), async ({ request }) => {
			const form = new URLSearchParams(await request.text());
			if (
				form.get("username") === user.email &&
				form.get("password") === TEST_PASSWORD
			) {
				return HttpResponse.json(tokenResponse);
			}
			return apiError(401, "not_authenticated", "Incorrect email or password");
		}),
	);
}

/** Start the test already signed in as `user`. */
export function signInAs(
	role: UserRole,
	overrides: Partial<UserDto> = {},
): UserDto {
	const user = makeUserDto({ role, ...overrides });
	tokenStorage.set(TEST_TOKEN);
	mockAuthApi(user);
	return user;
}
