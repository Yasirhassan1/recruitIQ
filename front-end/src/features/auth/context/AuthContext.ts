import { createContext } from "react";
import type {
	AuthStatus,
	LoginCredentials,
	RegisterPayload,
	User,
} from "../types";

export type AuthContextValue = {
	status: AuthStatus;
	user: User | null;
	login: (credentials: LoginCredentials) => Promise<User>;
	register: (payload: RegisterPayload) => Promise<User>;
	logout: () => void;
	/** Re-attempt loading the current user after a failure. */
	retry: () => void;
	isRetrying: boolean;
};

export const AuthContext = createContext<AuthContextValue | null>(null);
