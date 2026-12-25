import { useContext } from "react";
import type { User } from "../types";
import { AuthContext, type AuthContextValue } from "./AuthContext";

export function useAuth(): AuthContextValue {
	const context = useContext(AuthContext);
	if (!context) {
		throw new Error("useAuth must be used inside <AuthProvider>");
	}
	return context;
}

/** For components rendered only behind <ProtectedRoute>. */
export function useCurrentUser(): User {
	const { user } = useAuth();
	if (!user) {
		throw new Error("useCurrentUser must be used inside a protected route");
	}
	return user;
}
