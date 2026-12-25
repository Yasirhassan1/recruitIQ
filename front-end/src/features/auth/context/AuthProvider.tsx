import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useState,
} from "react";
import { setUnauthorizedHandler } from "../../../lib/api/client";
import { tokenStorage } from "../../../lib/tokenStorage";
import { authApi } from "../api/authApi";
import type { AuthStatus, LoginCredentials, RegisterPayload } from "../types";
import { AuthContext, type AuthContextValue } from "./AuthContext";

export const currentUserQueryKey = ["auth", "currentUser"] as const;
const CURRENT_USER_STALE_TIME_MS = 5 * 60 * 1000;

export function AuthProvider({ children }: { children: ReactNode }) {
	const queryClient = useQueryClient();
	const [token, setToken] = useState<string | null>(() => tokenStorage.get());

	const currentUserQuery = useQuery({
		queryKey: currentUserQueryKey,
		queryFn: authApi.getCurrentUser,
		enabled: token !== null,
		staleTime: CURRENT_USER_STALE_TIME_MS,
	});

	const logout = useCallback(() => {
		tokenStorage.clear();
		setToken(null);
		queryClient.clear();
	}, [queryClient]);

	useEffect(() => setUnauthorizedHandler(logout), [logout]);

	const login = useCallback(
		async (credentials: LoginCredentials) => {
			const { access_token: accessToken } = await authApi.login(credentials);
			tokenStorage.set(accessToken);
			try {
				const user = await queryClient.fetchQuery({
					queryKey: currentUserQueryKey,
					queryFn: authApi.getCurrentUser,
				});
				setToken(accessToken);
				return user;
			} catch (error) {
				tokenStorage.clear();
				throw error;
			}
		},
		[queryClient],
	);

	const register = useCallback(
		async (payload: RegisterPayload) => {
			await authApi.register(payload);
			return login({ email: payload.email, password: payload.password });
		},
		[login],
	);

	const {
		data: user,
		isPending,
		isError,
		isRefetching,
		refetch,
	} = currentUserQuery;

	const status: AuthStatus = useMemo(() => {
		if (token === null) return "unauthenticated";
		if (isError) return "error";
		if (isPending) return "loading";
		return "authenticated";
	}, [token, isError, isPending]);

	const value = useMemo<AuthContextValue>(
		() => ({
			status,
			user: status === "authenticated" ? (user ?? null) : null,
			login,
			register,
			logout,
			retry: () => void refetch(),
			isRetrying: isRefetching,
		}),
		[status, user, login, register, logout, refetch, isRefetching],
	);

	return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
