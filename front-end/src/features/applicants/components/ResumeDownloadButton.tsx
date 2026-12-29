import FileDownloadOutlined from "@mui/icons-material/FileDownloadOutlined";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import type { Applicant } from "../types";

type ResumeDownloadButtonProps = {
	applicant: Applicant;
	onDownload: (applicant: Applicant) => void;
	isDownloading: boolean;
};

/** Nothing is shown for applications made without a resume. */
export function ResumeDownloadButton({
	applicant,
	onDownload,
	isDownloading,
}: ResumeDownloadButtonProps) {
	if (!applicant.resume) return null;
	return (
		<Tooltip title="Download resume">
			<IconButton
				size="small"
				aria-label={`Download ${applicant.candidate.fullName}'s resume`}
				loading={isDownloading}
				onClick={() => onDownload(applicant)}
			>
				<FileDownloadOutlined fontSize="small" />
			</IconButton>
		</Tooltip>
	);
}
