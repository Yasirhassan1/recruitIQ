import Button from "@mui/material/Button";
import { useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router";
import { jobEditPath, PATHS } from "../../../app/paths";
import { useNotify } from "../../../components/feedback/NotificationContext";
import { PageHeader } from "../../../components/layout/PageHeader";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import { BackToJobsLink } from "../components/BackToJobsLink";
import { JobForm, type SubmitAction } from "../components/JobForm";
import { useCreateJob, usePublishJob } from "../hooks/useRecruiterJobs";
import { EMPTY_JOB_FORM } from "../schemas";
import type { JobInput } from "../types";

type CreateIntent = "publish" | "draft";

const SUBMIT_ACTIONS = [
	{ intent: "publish", label: "Publish job" },
	{ intent: "draft", label: "Save as draft", variant: "outlined" },
] as const satisfies readonly SubmitAction<CreateIntent>[];

export function CreateJobPage() {
	const navigate = useNavigate();
	const notify = useNotify();
	const createJob = useCreateJob();
	const publishJob = usePublishJob();
	const [pendingIntent, setPendingIntent] = useState<CreateIntent | null>(null);

	const handleSubmit = (input: JobInput, intent: CreateIntent) => {
		setPendingIntent(intent);
		createJob.mutate(input, {
			onError: () => setPendingIntent(null),
			onSuccess: (draft) => {
				if (intent === "draft") {
					notify(`"${draft.title}" saved as a draft`);
					navigate(PATHS.recruiterJobs);
					return;
				}
				// Two calls: if publishing fails the draft is kept, so send the
				// recruiter to it rather than letting a retry create a duplicate.
				publishJob.mutate(draft.id, {
					onSuccess: (job) => {
						notify(`"${job.title}" published`);
						navigate(PATHS.recruiterJobs);
					},
					onError: (error) => {
						notify(
							`Saved as a draft, but it could not be published. ${getApiErrorMessage(error)}`,
							"error",
						);
						navigate(jobEditPath(draft.id));
					},
				});
			},
		});
	};

	return (
		<>
			<PageHeader
				eyebrow={<BackToJobsLink />}
				title="New job"
				description="Publish now, or save a draft and publish when it is ready."
			/>
			<JobForm
				defaultValues={EMPTY_JOB_FORM}
				submitActions={SUBMIT_ACTIONS}
				onSubmit={handleSubmit}
				pendingIntent={pendingIntent}
				submitError={createJob.error}
				secondaryActions={
					<Button
						component={RouterLink}
						to={PATHS.recruiterJobs}
						color="inherit"
						disabled={pendingIntent !== null}
					>
						Cancel
					</Button>
				}
			/>
		</>
	);
}
