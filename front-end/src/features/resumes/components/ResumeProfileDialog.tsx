import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useId } from "react";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import { ResumeProfileView } from "../../screening/components/ResumeProfileView";
import { useResumeProfile } from "../../screening/hooks/useScreening";
import type { Resume } from "../types";

function LoadingState() {
	return (
		<Stack spacing={1.5} aria-busy="true" aria-label="Loading details">
			<Skeleton width="30%" />
			<Skeleton variant="rounded" height={28} />
			<Skeleton width="40%" />
			<Skeleton width="70%" />
			<Skeleton width="55%" />
		</Stack>
	);
}

function Details({ resumeId }: { resumeId: string }) {
	const query = useResumeProfile(resumeId);
	if (query.isPending) return <LoadingState />;
	if (query.isError) {
		return (
			<Alert
				severity="error"
				action={
					<Button color="inherit" size="small" onClick={() => query.refetch()}>
						Retry
					</Button>
				}
			>
				{getApiErrorMessage(query.error, "We couldn't load these details.")}
			</Alert>
		);
	}
	const { state, profile } = query.data;
	if (profile) {
		return (
			<Stack spacing={2.5}>
				<Typography variant="body2" color="textSecondary">
					This is what we read from your resume when matching you to jobs. If
					something is missing, make it clearer in your resume and upload it
					again.
				</Typography>
				<ResumeProfileView profile={profile} />
			</Stack>
		);
	}
	if (state === "failed") {
		return (
			<Alert severity="warning">
				We couldn't read the details of this resume automatically. Recruiters
				can still open the file. A simpler layout, exported from your editor as
				a PDF, usually reads better.
			</Alert>
		);
	}
	return (
		<Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
			<CircularProgress size={18} />
			<Typography color="textSecondary">
				We're reading this resume. Its details appear here in a moment.
			</Typography>
		</Stack>
	);
}

type ResumeProfileDialogProps = {
	/** The resume to show; null keeps the dialog closed. */
	resume: Resume | null;
	onClose: () => void;
};

/** What AI screening extracted from one of the candidate's resumes. */
export function ResumeProfileDialog({
	resume,
	onClose,
}: ResumeProfileDialogProps) {
	const titleId = useId();
	return (
		<Dialog
			open={resume !== null}
			onClose={onClose}
			aria-labelledby={titleId}
			maxWidth="sm"
			fullWidth
			scroll="paper"
		>
			<DialogTitle id={titleId} sx={{ pb: 0.5 }}>
				What we extracted
			</DialogTitle>
			{resume && (
				<Typography
					variant="body2"
					color="textSecondary"
					sx={{ px: 3, overflowWrap: "anywhere" }}
				>
					{resume.fileName}
				</Typography>
			)}
			<DialogContent sx={{ pt: 2 }}>
				{resume && <Details resumeId={resume.id} />}
			</DialogContent>
			<DialogActions>
				<Button onClick={onClose}>Close</Button>
			</DialogActions>
		</Dialog>
	);
}
