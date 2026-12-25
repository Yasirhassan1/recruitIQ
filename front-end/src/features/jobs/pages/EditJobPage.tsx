import GroupOutlined from "@mui/icons-material/GroupOutlined";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import { Link as RouterLink, useParams } from "react-router";
import { jobApplicantsPath } from "../../../app/paths";
import { useNotify } from "../../../components/feedback/NotificationContext";
import { PageHeader } from "../../../components/layout/PageHeader";
import {
	getApiErrorMessage,
	getApiErrorStatus,
} from "../../../lib/api/apiError";
import { formatDate } from "../../../lib/format/formatDate";
import { BackToJobsLink } from "../components/BackToJobsLink";
import { JobForm } from "../components/JobForm";
import { JobNotFound } from "../components/JobNotFound";
import { JobStatusChip } from "../components/JobStatusChip";
import { useJobLifecycle } from "../hooks/useJobLifecycle";
import { useRecruiterJob, useReplaceJob } from "../hooks/useRecruiterJobs";
import { canClose, canPublish, publishLabel } from "../jobActions";
import { jobToFormValues } from "../schemas";
import type { Job, JobInput } from "../types";

const SAVE_ACTIONS = [{ intent: "save", label: "Save changes" }] as const;
const HTTP_NOT_FOUND = 404;

function EditJobSkeleton() {
	return (
		<Stack spacing={3} aria-busy="true" aria-label="Loading job">
			<Skeleton variant="text" width="40%" height={56} />
			{[0, 1, 2].map((card) => (
				<Card key={card}>
					<CardContent>
						<Skeleton width="25%" />
						<Skeleton height={56} />
						<Skeleton height={56} />
					</CardContent>
				</Card>
			))}
		</Stack>
	);
}

function EditJobForm({ job }: { job: Job }) {
	const notify = useNotify();
	const replaceJob = useReplaceJob(job.id);
	const lifecycle = useJobLifecycle();

	const handleSubmit = (input: JobInput) => {
		replaceJob.mutate(input, {
			onSuccess: () => notify("Changes saved"),
		});
	};

	const statusLine = [
		job.publishedAt && `Published ${formatDate(job.publishedAt)}`,
		job.closedAt && `Closed ${formatDate(job.closedAt)}`,
		`Updated ${formatDate(job.updatedAt)}`,
	]
		.filter(Boolean)
		.join(" · ");

	return (
		<>
			<PageHeader
				eyebrow={<BackToJobsLink />}
				title={job.title}
				description={statusLine}
				actions={
					<>
						<JobStatusChip status={job.status} />
						<Button
							component={RouterLink}
							to={jobApplicantsPath(job.id)}
							variant="outlined"
							startIcon={<GroupOutlined />}
						>
							Applicants
						</Button>
						{canClose(job.status) && (
							<Button
								color="error"
								variant="outlined"
								disabled={lifecycle.isPending}
								onClick={() => lifecycle.requestClose(job)}
							>
								Close job
							</Button>
						)}
						{canPublish(job.status) && (
							<Button
								variant="contained"
								disabled={lifecycle.isPending}
								onClick={() => lifecycle.publish(job)}
							>
								{publishLabel(job.status)}
							</Button>
						)}
					</>
				}
			/>
			<JobForm
				defaultValues={jobToFormValues(job)}
				submitActions={SAVE_ACTIONS}
				onSubmit={handleSubmit}
				pendingIntent={replaceJob.isPending ? "save" : null}
				submitError={replaceJob.error}
			/>
			{lifecycle.confirmDialog}
		</>
	);
}

export function EditJobPage() {
	const { jobId = "" } = useParams();
	const jobQuery = useRecruiterJob(jobId);

	if (jobQuery.isPending) return <EditJobSkeleton />;
	if (jobQuery.isError) {
		if (getApiErrorStatus(jobQuery.error) === HTTP_NOT_FOUND)
			return <JobNotFound />;
		return (
			<Stack spacing={2}>
				<BackToJobsLink />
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
	// Keyed by id so moving between jobs starts a fresh form; a save or a
	// status change of the same job keeps whatever the recruiter is typing.
	return <EditJobForm key={jobQuery.data.id} job={jobQuery.data} />;
}
