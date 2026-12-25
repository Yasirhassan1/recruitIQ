import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router";
import { PATHS } from "../../../app/paths";
import { AuthLayout } from "../components/AuthLayout";
import { RegisterForm } from "../components/RegisterForm";

export function RegisterPage() {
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
			<RegisterForm />
		</AuthLayout>
	);
}
