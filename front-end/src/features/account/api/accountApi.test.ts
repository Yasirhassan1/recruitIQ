import { beforeEach, describe, expect, it } from "vitest";
import { tokenStorage } from "../../../lib/tokenStorage";
import {
	makeUserDto,
	TEST_PASSWORD,
	TEST_TOKEN,
} from "../../../test/authFixtures";
import { mockAccountApi, NEW_ACCESS_TOKEN } from "../test/accountFixtures";
import { accountApi } from "./accountApi";

beforeEach(() => {
	tokenStorage.set(TEST_TOKEN);
});

describe("accountApi", () => {
	it("renames the user and maps the answer", async () => {
		const requests = mockAccountApi(makeUserDto());

		const user = await accountApi.updateName("Cara Lee");

		expect(requests.names).toEqual([{ full_name: "Cara Lee" }]);
		expect(user.fullName).toBe("Cara Lee");
		expect(user.email).toBe("jane@example.com");
	});

	it("changes the password in snake_case and returns the new token", async () => {
		const requests = mockAccountApi(makeUserDto());

		const token = await accountApi.changePassword({
			currentPassword: TEST_PASSWORD,
			newPassword: "N3w-password",
		});

		expect(requests.passwords).toEqual([
			{ current_password: TEST_PASSWORD, new_password: "N3w-password" },
		]);
		expect(token.access_token).toBe(NEW_ACCESS_TOKEN);
	});
});
