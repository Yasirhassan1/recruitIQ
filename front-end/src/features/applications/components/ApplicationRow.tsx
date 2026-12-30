import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router";
import { jobDetailsPath } from "../../../app/paths";
import { formatDate } from "../../../lib/format/formatDate";
import {
	EMPLOYMENT_TYPE_LABELS,
	WORKPLACE_TYPE_LABELS,
} from "../../jobs/labels";
import { CANDIDATE_STAGE_COPY } from "../labels";
import type { Application } from "../types";
import { ApplicationStatusChip } from "./ApplicationStatusChip";

function jobSummary(application: Application): string {
	const { job } = application;
	return [
		EMPLOYMENT_TYPE_LABELS[job.employmentType],
		WORKPLACE_TYPE_LABELS[job.workplaceType],
		job.location,
	]
		.filter(Boolean)
		.join(" · ");
}

type ApplicationRowProps = {
	application: Application;
	/** The heading level of the job title, to fit the page's outline. */
	titleComponent?: "h2" | "h3";
};

/** One of the candidate's applications: the job, when they applied, and where
 * it stands. Renders an `li`. */
export function ApplicationRow({
	application,
	titleComponent = "h2",
}: ApplicationRowProps) {
	const { job, status } = application;
	return (
		<Stack
			component="li"
			direction={{ xs: "column", sm: "row" }}
			spacing={{ xs: 1.5, sm: 3 }}
			sx={{ p: { xs: 2, sm: 3 }, justifyContent: "space-between" }}
		>
			<Stack spacing={0.5} sx={{ minWidth: 0 }}>
				<Typography
					variant="subtitle1"
					component={titleComponent}
					sx={{ fontWeight: 600 }}
				>
					{job.isOpen ? (
						<Link
							component={RouterLink}
							to={jobDetailsPath(job.id)}
							color="inherit"
							underline="hover"
							sx={{ overflowWrap: "anywhere" }}
						>
							{job.title}
						</Link>
					) : (
						// A closed job's page is gone; the title stays for the record.
						<Box component="span" sx={{ overflowWrap: "anywhere" }}>
							{job.title}
						</Box>
					)}
				</Typography>
				<Typography variant="body2" color="textSecondary">
					{jobSummary(application)}
				</Typography>
				<Typography variant="body2" color="textSecondary">
					Applied {formatDate(application.appliedAt)}
					{!job.isOpen && " · This job is closed"}
				</Typography>
			</Stack>
			<Stack
				spacing={0.75}
				sx={{
					alignItems: { xs: "flex-start", sm: "flex-end" },
					flexShrink: 0,
					maxWidth: { sm: 280 },
				}}
			>
				<ApplicationStatusChip status={status} />
				<Typography
					variant="body2"
					color="textSecondary"
					sx={{ textAlign: { sm: "right" } }}
				>
					{CANDIDATE_STAGE_COPY[status].description}
				</Typography>
			</Stack>
		</Stack>
	);
}
