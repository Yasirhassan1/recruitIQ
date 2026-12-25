import { type ReactNode, useState } from "react";
import { ConfirmDialog } from "../../../components/feedback/ConfirmDialog";
import { useNotify } from "../../../components/feedback/NotificationContext";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import type { Job } from "../types";
import { useCloseJob, usePublishJob } from "./useRecruiterJobs";

type JobLifecycle = {
	publish: (job: Job) => void;
	/** Asks for confirmation first: closing stops new applications. */
	requestClose: (job: Job) => void;
	isPending: boolean;
	/** Render this once; it is the close confirmation dialog. */
	confirmDialog: ReactNode;
};

export function useJobLifecycle(): JobLifecycle {
	const notify = useNotify();
	const publishMutation = usePublishJob();
	const closeMutation = useCloseJob();
	const [jobToClose, setJobToClose] = useState<Job | null>(null);

	const publish = (job: Job) => {
		const verb = job.status === "closed" ? "reopened" : "published";
		publishMutation.mutate(job.id, {
			onSuccess: () => notify(`"${job.title}" ${verb}`),
			onError: (error) => notify(getApiErrorMessage(error), "error"),
		});
	};

	const confirmClose = () => {
		if (!jobToClose) return;
		closeMutation.mutate(jobToClose.id, {
			onSuccess: () => notify(`"${jobToClose.title}" closed`),
			onError: (error) => notify(getApiErrorMessage(error), "error"),
			onSettled: () => setJobToClose(null),
		});
	};

	return {
		publish,
		requestClose: setJobToClose,
		isPending: publishMutation.isPending || closeMutation.isPending,
		confirmDialog: (
			<ConfirmDialog
				open={jobToClose !== null}
				title="Close this job?"
				description={`Candidates will no longer be able to find or apply to "${jobToClose?.title ?? ""}". You can reopen it later.`}
				confirmLabel="Close job"
				destructive
				isConfirming={closeMutation.isPending}
				onConfirm={confirmClose}
				onCancel={() => setJobToClose(null)}
			/>
		),
	};
}
