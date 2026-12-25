import { Navigate } from "react-router";
import { getRoleHomePath } from "../../../app/paths";
import { useCurrentUser } from "../context/useAuth";

export function RoleHomeRedirect() {
	const user = useCurrentUser();
	return <Navigate to={getRoleHomePath(user.role)} replace />;
}
