import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import { Link as RouterLink, useSearchParams } from "react-router";
import { PATHS, REGISTER_ROLE_PARAM } from "../../../app/paths";
import { AuthLayout } from "../components/AuthLayout";
import { RegisterForm } from "../components/RegisterForm";
import { isUserRole } from "../types";

export function RegisterPage() {
	const [searchParams] = useSearchParams();
	const requestedRole = searchParams.get(REGISTER_ROLE_PARAM);
	// Links such as "Join as a recruiter" preselect the account type; anything
	// else falls back to the form's default.
	const defaultRole = isUserRole(requestedRole) ? requestedRole : undefined;

	return (
		<AuthLayout
			title="Create your account"
			subtitle="Join as a candidate to find roles, or as a recruiter to hire."
			footer={
				<Typography variant="body2" color="textSecondary">
					Already have an account?{" "}
					<Link
						component={RouterLink}
						to={PATHS.login}
						sx={{ fontWeight: 600 }}
					>
						Sign in
					</Link>
				</Typography>
			}
		>
			<RegisterForm defaultRole={defaultRole} />
		</AuthLayout>
	);
}
