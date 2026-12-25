import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import Button from "@mui/material/Button";
import { type ChangeEvent, useRef } from "react";
import { useNotify } from "../../../components/feedback/NotificationContext";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import { RESUME_ACCEPT, validateResumeFile } from "../constants";
import { useUploadResume } from "../hooks/useResumes";

export function ResumeUploadButton({
	disabled = false,
}: {
	disabled?: boolean;
}) {
	const notify = useNotify();
	const upload = useUploadResume();
	const inputRef = useRef<HTMLInputElement>(null);

	const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
		const file = event.target.files?.[0];
		// Cleared so choosing the same file again still triggers a change.
		event.target.value = "";
		if (!file) return;
		const problem = validateResumeFile(file);
		if (problem) {
			notify(problem, "error");
			return;
		}
		upload.mutate(file, {
			onSuccess: (resume) => notify(`"${resume.fileName}" uploaded`),
			onError: (error) =>
				notify(getApiErrorMessage(error, "The upload failed."), "error"),
		});
	};

	return (
		<>
			<Button
				variant="contained"
				startIcon={<UploadFileOutlined />}
				loading={upload.isPending}
				loadingPosition="start"
				disabled={disabled}
				onClick={() => inputRef.current?.click()}
			>
				{upload.isPending ? "Uploading" : "Upload resume"}
			</Button>
			<input
				ref={inputRef}
				type="file"
				accept={RESUME_ACCEPT}
				hidden
				data-testid="resume-file-input"
				onChange={handleChange}
			/>
		</>
	);
}
