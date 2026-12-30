import { HttpResponse, http } from "msw";
import { apiError, TEST_PASSWORD } from "../../../test/authFixtures";
import { apiUrl, server } from "../../../test/server";
import type { UserDto } from "../../auth/api/authApi";

export const NEW_ACCESS_TOKEN = "token-issued-after-password-change";

type PasswordBody = { current_password: string; new_password: string };

/**
 * PATCH /users/me renames `user`; POST /users/me/password accepts
 * TEST_PASSWORD as the current one and answers with NEW_ACCESS_TOKEN.
 */
export function mockAccountApi(user: UserDto) {
	const requests = {
		names: [] as unknown[],
		passwords: [] as PasswordBody[],
	};
	server.use(
		http.patch(apiUrl("/users/me"), async ({ request }) => {
			const body = (await request.json()) as { full_name: string };
			requests.names.push(body);
			return HttpResponse.json({ ...user, full_name: body.full_name.trim() });
		}),
		http.post(apiUrl("/users/me/password"), async ({ request }) => {
			const body = (await request.json()) as PasswordBody;
			requests.passwords.push(body);
			if (body.current_password !== TEST_PASSWORD) {
				return apiError(
					400,
					"incorrect_password",
					"Your current password is incorrect",
				);
			}
			return HttpResponse.json({
				access_token: NEW_ACCESS_TOKEN,
				token_type: "bearer",
				expires_in: 3600,
			});
		}),
	);
	return requests;
}
