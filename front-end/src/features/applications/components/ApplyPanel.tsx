import CheckCircleOutlined from "@mui/icons-material/CheckCircleOutlined";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Link from "@mui/material/Link";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link as RouterLink } from "react-router";
import { PATHS } from "../../../app/paths";
import { useNotify } from "../../../components/feedback/NotificationContext";
import {
	getApiErrorCode,
	getApiErrorMessage,
	getApiErrorStatus,
} from "../../../lib/api/apiError";
import { formatDate } from "../../../lib/format/formatDate";
import { jobBoardKeys } from "../../jobs/hooks/useJobBoard";
import type { PublishedJob } from "../../jobs/types";
import { useMyResumes } from "../../resumes/hooks/useResumes";
import type { Resume } from "../../resumes/types";
import { useApplicationForJob, useApplyToJob } from "../hooks/useApplications";
import { CANDIDATE_STAGE_COPY } from "../labels";
import type { Application } from "../types";
import { ApplicationStatusChip } from "./ApplicationStatusChip";
import { ApplyDialog } from "./ApplyDialog";

const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;

function AppliedSummary({ application }: { application: Application }) {
	return (
		<Stack spacing={1.5}>
			<Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
				<CheckCircleOutlined color="success" fontSize="small" />
				<Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600 }}>
					You applied on {formatDate(application.appliedAt)}
				</Typography>
			</Stack>
			<Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
				<Typography variant="body2" color="textSecondary">
					Status
				</Typography>
				<ApplicationStatusChip status={application.status} />
			</Stack>
			<Typography variant="body2" color="textSecondary">
				{CANDIDATE_STAGE_COPY[application.status].description}
			</Typography>
			<Link component={RouterLink} to={PATHS.myApplications} variant="body2">
				View my applications
			</Link>
		</Stack>
	);
}

function NoResumePrompt() {
	return (
		<Stack spacing={2}>
			<Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600 }}>
				Upload a resume to apply
			</Typography>
			<Typography variant="body2" color="textSecondary">
				Applications include a resume. Upload one as a PDF or Word file, then
				come back to this job.
			</Typography>
			<Button
				component={RouterLink}
				to={PATHS.resumes}
				variant="contained"
				size="large"
				fullWidth
			>
				Upload a resume
			</Button>
		</Stack>
	);
}

function ApplyPrompt({ onApply }: { onApply: () => void }) {
	return (
		<Stack spacing={2}>
			<Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600 }}>
				Interested in this role?
			</Typography>
			<Typography variant="body2" color="textSecondary">
				Choose which of your resumes to send. The recruiter will also see your
				name and email address.
			</Typography>
			<Button variant="contained" size="large" fullWidth onClick={onApply}>
				Apply now
			</Button>
		</Stack>
	);
}

function RetryAlert({
	message,
	onRetry,
}: {
	message: string;
	onRetry: () => void;
}) {
	return (
		<Alert
			severity="error"
			action={
				<Button color="inherit" size="small" onClick={onRetry}>
					Retry
				</Button>
			}
		>
			{message}
		</Alert>
	);
}

/** Apply to a job with one of your resumes, or see the application already made. */
export function ApplyPanel({ job }: { job: PublishedJob }) {
	const notify = useNotify();
	const queryClient = useQueryClient();
	const applicationQuery = useApplicationForJob(job.id);
	const resumesQuery = useMyResumes();
	const applyMutation = useApplyToJob();
	const [isConfirming, setIsConfirming] = useState(false);

	const submit = (resumeId: string) => {
		applyMutation.mutate(
			{ jobId: job.id, resumeId },
			{
				onSuccess: () => notify("Application submitted"),
				onError: (error) => {
					const status = getApiErrorStatus(error);
					if (status === HTTP_CONFLICT) {
						// Applied meanwhile, e.g. in another tab: show that application.
						notify(getApiErrorMessage(error), "info");
						void applicationQuery.refetch();
					} else if (getApiErrorCode(error) === "resume_not_found") {
						// Deleted in another tab: show the current list to choose again.
						notify(getApiErrorMessage(error), "error");
						void resumesQuery.refetch();
					} else if (status === HTTP_NOT_FOUND) {
						// Closed meanwhile: reloading the job shows it is unavailable.
						notify("This job is no longer accepting applications", "error");
						void queryClient.invalidateQueries({
							queryKey: jobBoardKeys.detail(job.id),
						});
					} else {
						notify(getApiErrorMessage(error), "error");
					}
				},
				onSettled: () => setIsConfirming(false),
			},
		);
	};

	const isPending = applicationQuery.isPending || resumesQuery.isPending;
	const loadError = applicationQuery.error ?? resumesQuery.error;
	const retry = () => {
		if (applicationQuery.isError) void applicationQuery.refetch();
		if (resumesQuery.isError) void resumesQuery.refetch();
	};
	const resumes: Resume[] = resumesQuery.data ?? [];

	return (
		<Card>
			<CardContent sx={{ p: { xs: 2, sm: 3 } }}>
				{isPending ? (
					<Stack
						spacing={1}
						aria-busy="true"
						aria-label="Checking your application"
					>
						<Skeleton width="60%" />
						<Skeleton variant="rounded" height={40} />
					</Stack>
				) : applicationQuery.data ? (
					// Shown even if resumes failed to load: they are not needed here.
					<AppliedSummary application={applicationQuery.data} />
				) : loadError ? (
					<RetryAlert
						message={getApiErrorMessage(
							loadError,
							"We couldn't check whether you have applied.",
						)}
						onRetry={retry}
					/>
				) : resumes.length === 0 ? (
					<NoResumePrompt />
				) : (
					<ApplyPrompt onApply={() => setIsConfirming(true)} />
				)}
			</CardContent>
			<ApplyDialog
				open={isConfirming}
				jobTitle={job.title}
				resumes={resumes}
				isSubmitting={applyMutation.isPending}
				onSubmit={submit}
				onCancel={() => setIsConfirming(false)}
			/>
		</Card>
	);
}
