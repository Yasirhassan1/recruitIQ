import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router";
import { PATHS } from "../../../app/paths";
import { AuthLayout } from "../components/AuthLayout";
import { LoginForm } from "../components/LoginForm";

export function LoginPage() {
	return (
		<AuthLayout
			title="Sign in"
			subtitle="Welcome back. Sign in to continue to RecruitIQ."
			footer={
				<Typography variant="body2" color="textSecondary">
					New to RecruitIQ?{" "}
					<Link
						component={RouterLink}
						to={PATHS.register}
						sx={{ fontWeight: 600 }}
					>
						Create an account
					</Link>
				</Typography>
			}
		>
			<LoginForm />
		</AuthLayout>
	);
}
