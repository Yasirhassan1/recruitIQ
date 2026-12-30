import { apiClient } from "../../../lib/api/client";
import {
	type TokenResponseDto,
	toUser,
	type UserDto,
} from "../../auth/api/authApi";
import type { User } from "../../auth/types";

export type PasswordChange = {
	currentPassword: string;
	newPassword: string;
};

export const accountApi = {
	async updateName(fullName: string): Promise<User> {
		const { data } = await apiClient.patch<UserDto>("/users/me", {
			full_name: fullName,
		});
		return toUser(data);
	},

	/** Signs out every other session; resolves with a new token for this one. */
	async changePassword({
		currentPassword,
		newPassword,
	}: PasswordChange): Promise<TokenResponseDto> {
		const { data } = await apiClient.post<TokenResponseDto>(
			"/users/me/password",
			{ current_password: currentPassword, new_password: newPassword },
		);
		return data;
	},
};
