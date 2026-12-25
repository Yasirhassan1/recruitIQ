import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router";
import { PATHS } from "../app/paths";

export function NotFoundPage() {
	return (
		<Box
			component="main"
			sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 3 }}
		>
			<Stack spacing={2} sx={{ textAlign: "center", alignItems: "center" }}>
				<Typography variant="overline" color="textSecondary">
					404
				</Typography>
				<Typography variant="h1">Page not found</Typography>
				<Typography color="textSecondary">
					The page you are looking for does not exist or has moved.
				</Typography>
				<Button component={RouterLink} to={PATHS.home} variant="contained">
					Go to dashboard
				</Button>
			</Stack>
		</Box>
	);
}
