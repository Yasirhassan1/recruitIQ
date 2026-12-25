import { Navigate, Outlet, useLocation } from "react-router";
import { getRoleHomePath, PATHS } from "../../../app/paths";
import { FullPageError } from "../../../components/feedback/FullPageError";
import { FullPageLoader } from "../../../components/feedback/FullPageLoader";
import { useAuth } from "../context/useAuth";
import type { UserRole } from "../types";

export type RedirectState = { from?: string };

type ProtectedRouteProps = {
	/** Omit to allow any signed-in user. */
	allowedRoles?: readonly UserRole[];
};

export const SESSION_ERROR_MESSAGE =
	"We couldn't load your account. Check your connection and try again.";

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
	const { status, user, retry, isRetrying } = useAuth();
	const location = useLocation();

	if (status === "loading") {
		return <FullPageLoader />;
	}
	if (status === "error") {
		return (
			<FullPageError
				message={SESSION_ERROR_MESSAGE}
				onRetry={retry}
				isRetrying={isRetrying}
			/>
		);
	}
	if (!user) {
		const state: RedirectState = { from: location.pathname + location.search };
		return <Navigate to={PATHS.login} replace state={state} />;
	}
	if (allowedRoles && !allowedRoles.includes(user.role)) {
		return <Navigate to={getRoleHomePath(user.role)} replace />;
	}
	return <Outlet />;
}
