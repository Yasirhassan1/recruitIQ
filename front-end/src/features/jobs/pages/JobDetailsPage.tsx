import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Link as RouterLink, useParams } from "react-router";
import { PATHS } from "../../../app/paths";
import { BackLink } from "../../../components/navigation/BackLink";
import {
	getApiErrorMessage,
	getApiErrorStatus,
} from "../../../lib/api/apiError";
import { ApplyPanel } from "../../applications/components/ApplyPanel";
import { JobFacts } from "../components/JobFacts";
import { SkillChips } from "../components/SkillChips";
import { usePublishedJob } from "../hooks/useJobBoard";
import type { PublishedJob } from "../types";

const HTTP_NOT_FOUND = 404;

function BackToBoard() {
	return <BackLink to={PATHS.jobBoard}>All jobs</BackLink>;
}

function JobDetailsSkeleton() {
	return (
		<Stack spacing={3} aria-busy="true" aria-label="Loading job">
			<Skeleton width="50%" height={56} />
			<Skeleton width="70%" />
			<Card>
				<CardContent>
					<Skeleton width="30%" />
					<Skeleton />
					<Skeleton />
					<Skeleton width="80%" />
				</CardContent>
			</Card>
		</Stack>
	);
}

function JobUnavailable() {
	return (
		<Stack spacing={2} sx={{ alignItems: "flex-start" }}>
			<BackToBoard />
			<Typography variant="h2" component="h1">
				This job is no longer available
			</Typography>
			<Typography color="textSecondary">
				It may have been filled or closed by the recruiter.
			</Typography>
			<Button component={RouterLink} to={PATHS.jobBoard} variant="contained">
				Browse open jobs
			</Button>
		</Stack>
	);
}

function JobDetails({ job }: { job: PublishedJob }) {
	return (
		<Box
			sx={{
				display: "grid",
				gap: 3,
				gridTemplateColumns: {
					xs: "minmax(0, 1fr)",
					md: "minmax(0, 1fr) 320px",
				},
				gridTemplateAreas: {
					xs: '"header" "apply" "content"',
					md: '"header header" "content apply"',
				},
				alignItems: "start",
			}}
		>
			<Stack spacing={1.5} sx={{ gridArea: "header" }}>
				<BackToBoard />
				<Typography
					variant="h2"
					component="h1"
					sx={{ overflowWrap: "anywhere" }}
				>
					{job.title}
				</Typography>
				<JobFacts job={job} />
			</Stack>

			{/* Before the description in the DOM too, so it is reached early by
			    keyboard and screen readers, not after 20,000 characters. */}
			<Box
				component="aside"
				aria-label="Apply"
				sx={{ gridArea: "apply", position: { md: "sticky" }, top: { md: 88 } }}
			>
				<ApplyPanel job={job} />
			</Box>

			<Stack spacing={3} sx={{ gridArea: "content" }}>
				{job.requiredSkills.length > 0 && (
					<Card>
						<CardContent sx={{ p: { xs: 2, sm: 3 } }}>
							<Typography variant="h5" component="h2" sx={{ mb: 2 }}>
								Skills
							</Typography>
							<SkillChips skills={job.requiredSkills} />
						</CardContent>
					</Card>
				)}

				<Card>
					<CardContent sx={{ p: { xs: 2, sm: 3 } }}>
						<Typography variant="h5" component="h2" sx={{ mb: 2 }}>
							About the role
						</Typography>
						{/* Plain text, rendered as text: the recruiter's line breaks are kept
						    and nothing in it is interpreted as HTML. */}
						<Typography
							sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
						>
							{job.description}
						</Typography>
					</CardContent>
				</Card>
			</Stack>
		</Box>
	);
}

export function JobDetailsPage() {
	const { jobId = "" } = useParams();
	const jobQuery = usePublishedJob(jobId);

	if (jobQuery.isPending) return <JobDetailsSkeleton />;
	if (jobQuery.isError) {
		if (getApiErrorStatus(jobQuery.error) === HTTP_NOT_FOUND) {
			return <JobUnavailable />;
		}
		return (
			<Stack spacing={2}>
				<BackToBoard />
				<Alert
					severity="error"
					action={
						<Button
							color="inherit"
							size="small"
							onClick={() => jobQuery.refetch()}
						>
							Retry
						</Button>
					}
				>
					{getApiErrorMessage(jobQuery.error, "We couldn't load this job.")}
				</Alert>
			</Stack>
		);
	}
	return <JobDetails job={jobQuery.data} />;
}
