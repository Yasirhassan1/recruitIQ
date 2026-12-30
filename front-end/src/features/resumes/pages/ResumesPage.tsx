import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { ConfirmDialog } from "../../../components/feedback/ConfirmDialog";
import { useNotify } from "../../../components/feedback/NotificationContext";
import { PageHeader } from "../../../components/layout/PageHeader";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import { resumesApi } from "../api/resumesApi";
import { ResumeList } from "../components/ResumeList";
import { ResumeProfileDialog } from "../components/ResumeProfileDialog";
import { ResumeUploadButton } from "../components/ResumeUploadButton";
import { MAX_RESUMES } from "../constants";
import { useFileDownload } from "../hooks/useFileDownload";
import { useDeleteResume, useMyResumes } from "../hooks/useResumes";
import type { Resume } from "../types";

function ListSkeleton() {
	return (
		<Stack
			spacing={2}
			sx={{ p: 2 }}
			aria-busy="true"
			aria-label="Loading resumes"
		>
			{[0, 1].map((row) => (
				<Stack
					key={row}
					direction="row"
					spacing={2}
					sx={{ alignItems: "center" }}
				>
					<Skeleton variant="rounded" width={24} height={24} />
					<Stack sx={{ flex: 1 }}>
						<Skeleton width="40%" />
						<Skeleton width="25%" />
					</Stack>
				</Stack>
			))}
		</Stack>
	);
}

function EmptyState() {
	return (
		<Stack
			spacing={1.5}
			sx={{ alignItems: "center", textAlign: "center", py: 8, px: 2 }}
		>
			<DescriptionOutlined sx={{ fontSize: 40, color: "text.disabled" }} />
			<Typography variant="h5" component="h2">
				No resumes yet
			</Typography>
			<Typography color="textSecondary" sx={{ maxWidth: 440 }}>
				Upload your resume as a PDF or Word (DOCX) file. You choose which resume
				to send each time you apply.
			</Typography>
		</Stack>
	);
}

export function ResumesPage() {
	const notify = useNotify();
	const resumesQuery = useMyResumes();
	const deleteResume = useDeleteResume();
	const { download, pendingKey } = useFileDownload();
	const [toDelete, setToDelete] = useState<Resume | null>(null);
	const [toView, setToView] = useState<Resume | null>(null);

	const resumes = resumesQuery.data;
	const isFull = (resumes?.length ?? 0) >= MAX_RESUMES;

	const confirmDelete = () => {
		if (!toDelete) return;
		deleteResume.mutate(toDelete.id, {
			onSuccess: () => notify(`"${toDelete.fileName}" deleted`),
			onError: (error) => notify(getApiErrorMessage(error), "error"),
			onSettled: () => setToDelete(null),
		});
	};

	return (
		<>
			<PageHeader
				title="Resumes"
				description={`PDF or Word (DOCX), up to 5 MB each. You can keep up to ${MAX_RESUMES} resumes.`}
				actions={<ResumeUploadButton disabled={!resumes || isFull} />}
			/>
			{isFull && (
				<Alert severity="info" sx={{ mb: 2 }}>
					You have {MAX_RESUMES} resumes, the most you can keep. Delete one to
					upload another.
				</Alert>
			)}
			<Card>
				{resumesQuery.isPending ? (
					<ListSkeleton />
				) : resumesQuery.isError ? (
					<Alert
						severity="error"
						sx={{ m: 2 }}
						action={
							<Button
								color="inherit"
								size="small"
								onClick={() => resumesQuery.refetch()}
							>
								Retry
							</Button>
						}
					>
						{getApiErrorMessage(
							resumesQuery.error,
							"We couldn't load your resumes.",
						)}
					</Alert>
				) : resumesQuery.data.length === 0 ? (
					<EmptyState />
				) : (
					<ResumeList
						resumes={resumesQuery.data}
						downloadingId={pendingKey}
						onDelete={setToDelete}
						onViewDetails={setToView}
						onDownload={(resume) =>
							download({
								key: resume.id,
								fetchUrl: () => resumesApi.getDownloadUrl(resume.id),
							})
						}
					/>
				)}
			</Card>
			<ResumeProfileDialog resume={toView} onClose={() => setToView(null)} />
			<ConfirmDialog
				open={toDelete !== null}
				title="Delete this resume?"
				description={`"${toDelete?.fileName ?? ""}" will be removed. Resumes you have sent with an application are kept for the recruiter and can't be deleted.`}
				confirmLabel="Delete"
				destructive
				isConfirming={deleteResume.isPending}
				onConfirm={confirmDelete}
				onCancel={() => setToDelete(null)}
			/>
		</>
	);
}
