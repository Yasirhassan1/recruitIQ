import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router";
import { PATHS } from "../../../app/paths";
import { BackToJobsLink } from "./BackToJobsLink";

/** Shown for unknown jobs and other recruiters' jobs alike. */
export function JobNotFound() {
	return (
		<Stack spacing={2} sx={{ alignItems: "flex-start" }}>
			<BackToJobsLink />
			<Typography variant="h2" component="h1">
				Job not found
			</Typography>
			<Typography color="textSecondary">
				It may have been removed, or it belongs to another recruiter.
			</Typography>
			<Button
				component={RouterLink}
				to={PATHS.recruiterJobs}
				variant="contained"
			>
				Back to jobs
			</Button>
		</Stack>
	);
}
