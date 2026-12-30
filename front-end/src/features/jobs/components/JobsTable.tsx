import Link from "@mui/material/Link";
import Skeleton from "@mui/material/Skeleton";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router";
import { jobEditPath } from "../../../app/paths";
import { formatDate } from "../../../lib/format/formatDate";
import { visuallyHidden } from "../../../theme/visuallyHidden";
import { EMPLOYMENT_TYPE_LABELS, WORKPLACE_TYPE_LABELS } from "../labels";
import type { Job } from "../types";
import { JobRowActions } from "./JobRowActions";
import { JobStatusChip } from "./JobStatusChip";

const SKELETON_ROWS = 5;
// Secondary columns are dropped on phones; the title cell repeats their essentials.
const DESKTOP_ONLY = { display: { xs: "none", md: "table-cell" } } as const;

type JobsTableProps = {
	jobs: Job[] | undefined;
	isLoading: boolean;
	/** Older rows are shown while a new page or filter loads. */
	isRefreshing?: boolean;
	onPublish: (job: Job) => void;
	onClose: (job: Job) => void;
	actionsDisabled: boolean;
};

function jobSummary(job: Job): string {
	return [WORKPLACE_TYPE_LABELS[job.workplaceType], job.location]
		.filter(Boolean)
		.join(" · ");
}

export function JobsTable({
	jobs,
	isLoading,
	isRefreshing = false,
	onPublish,
	onClose,
	actionsDisabled,
}: JobsTableProps) {
	return (
		<TableContainer
			sx={{
				// Contains the visually hidden header label, which is absolutely
				// positioned and would otherwise widen the page on narrow screens.
				position: "relative",
				opacity: isRefreshing ? 0.6 : 1,
				transition: (theme) => theme.transitions.create("opacity"),
			}}
		>
			<Table aria-label="Jobs" aria-busy={isLoading || isRefreshing}>
				<TableHead>
					<TableRow>
						<TableCell>Title</TableCell>
						<TableCell>Status</TableCell>
						<TableCell sx={DESKTOP_ONLY}>Type</TableCell>
						<TableCell sx={DESKTOP_ONLY}>Updated</TableCell>
						<TableCell align="right">
							<Typography component="span" sx={visuallyHidden}>
								Actions
							</Typography>
						</TableCell>
					</TableRow>
				</TableHead>
				<TableBody>
					{isLoading
						? Array.from({ length: SKELETON_ROWS }, (_, index) => (
								// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
								<TableRow key={index}>
									<TableCell>
										<Skeleton width="60%" />
										<Skeleton width="35%" />
									</TableCell>
									<TableCell>
										<Skeleton width={72} />
									</TableCell>
									<TableCell sx={DESKTOP_ONLY}>
										<Skeleton width={80} />
									</TableCell>
									<TableCell sx={DESKTOP_ONLY}>
										<Skeleton width={90} />
									</TableCell>
									<TableCell />
								</TableRow>
							))
						: jobs?.map((job) => (
								<TableRow key={job.id} hover>
									<TableCell sx={{ maxWidth: 360 }}>
										<Link
											component={RouterLink}
											to={jobEditPath(job.id)}
											underline="hover"
											color="inherit"
											sx={{ fontWeight: 600, overflowWrap: "anywhere" }}
										>
											{job.title}
										</Link>
										<Typography variant="body2" color="textSecondary">
											{jobSummary(job)}
										</Typography>
									</TableCell>
									<TableCell>
										<JobStatusChip status={job.status} />
									</TableCell>
									<TableCell sx={DESKTOP_ONLY}>
										{EMPLOYMENT_TYPE_LABELS[job.employmentType]}
									</TableCell>
									<TableCell sx={{ ...DESKTOP_ONLY, whiteSpace: "nowrap" }}>
										{formatDate(job.updatedAt)}
									</TableCell>
									<TableCell align="right">
										<JobRowActions
											job={job}
											onPublish={onPublish}
											onClose={onClose}
											disabled={actionsDisabled}
										/>
									</TableCell>
								</TableRow>
							))}
				</TableBody>
			</Table>
		</TableContainer>
	);
}
