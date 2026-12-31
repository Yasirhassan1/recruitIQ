import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router";
import { PATHS, registerPath } from "../../../app/paths";
import { Logo } from "../../../components/brand/Logo";

export function LandingFooter() {
	return (
		<Box
			component="footer"
			sx={{ borderTop: 1, borderColor: "divider", py: 5 }}
		>
			<Container maxWidth="lg">
				<Stack
					direction={{ xs: "column", sm: "row" }}
					spacing={3}
					sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}
				>
					<Stack spacing={1}>
						<Logo />
						<Typography variant="body2" sx={{ color: "text.secondary" }}>
							AI-powered recruitment and candidate screening.
						</Typography>
					</Stack>
					<Stack
						direction="row"
						spacing={3}
						component="nav"
						aria-label="Account"
					>
						<Link
							component={RouterLink}
							to={PATHS.login}
							color="textSecondary"
							underline="hover"
						>
							Sign in
						</Link>
						<Link
							component={RouterLink}
							to={registerPath()}
							color="textSecondary"
							underline="hover"
						>
							Create account
						</Link>
					</Stack>
				</Stack>
				<Typography
					variant="caption"
					component="p"
					sx={{ color: "text.secondary", mt: 4 }}
				>
					© {new Date().getFullYear()} RecruitIQ. Photos from{" "}
					<Link
						href="https://unsplash.com/license"
						target="_blank"
						rel="noopener noreferrer"
						color="inherit"
						underline="always"
					>
						Unsplash
					</Link>
					.
				</Typography>
			</Container>
		</Box>
	);
}
