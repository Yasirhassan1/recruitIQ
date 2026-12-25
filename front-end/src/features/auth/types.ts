export const USER_ROLES = ["candidate", "recruiter"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export type User = {
	id: string;
	email: string;
	fullName: string;
	role: UserRole;
	isActive: boolean;
	createdAt: string;
};

export type LoginCredentials = {
	email: string;
	password: string;
};

export type RegisterPayload = LoginCredentials & {
	fullName: string;
	role: UserRole;
};

export type AuthStatus =
	| "loading"
	| "authenticated"
	| "unauthenticated"
	| "error";
