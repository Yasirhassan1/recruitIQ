import { Navigate, Outlet, useLocation } from "react-router";
import { getRoleHomePath, isSafeRedirectPath } from "../../../app/paths";
import { FullPageLoader } from "../../../components/feedback/FullPageLoader";
import { useAuth } from "../context/useAuth";
import type { RedirectState } from "./ProtectedRoute";

/** The landing, login and registration pages: signed-in users are sent on to the app. */
export function GuestOnlyRoute() {
	const { status, user } = useAuth();
	const location = useLocation();

	if (status === "loading") {
		return <FullPageLoader />;
	}
	if (user) {
		const from = (location.state as RedirectState | null)?.from;
		const target = isSafeRedirectPath(from) ? from : getRoleHomePath(user.role);
		return <Navigate to={target} replace />;
	}
	return <Outlet />;
}
