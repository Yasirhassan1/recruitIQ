import { apiClient } from "../../../lib/api/client";
import type {
	LoginCredentials,
	RegisterPayload,
	User,
	UserRole,
} from "../types";

/** User as the API sends it (snake_case). */
export type UserDto = {
	id: string;
	email: string;
	full_name: string;
	role: UserRole;
	is_active: boolean;
	created_at: string;
};

export type TokenResponseDto = {
	access_token: string;
	token_type: "bearer";
	expires_in: number;
};

export function toUser(dto: UserDto): User {
	return {
		id: dto.id,
		email: dto.email,
		fullName: dto.full_name,
		role: dto.role,
		isActive: dto.is_active,
		createdAt: dto.created_at,
	};
}

export const authApi = {
	async login({
		email,
		password,
	}: LoginCredentials): Promise<TokenResponseDto> {
		// OAuth2 password flow: form-encoded, and the email goes in "username".
		const form = new URLSearchParams({ username: email, password });
		const { data } = await apiClient.post<TokenResponseDto>(
			"/auth/login",
			form,
		);
		return data;
	},

	async register(payload: RegisterPayload): Promise<User> {
		const { data } = await apiClient.post<UserDto>("/auth/register", {
			email: payload.email,
			password: payload.password,
			full_name: payload.fullName,
			role: payload.role,
		});
		return toUser(data);
	},

	async getCurrentUser(): Promise<User> {
		const { data } = await apiClient.get<UserDto>("/users/me");
		return toUser(data);
	},
};
