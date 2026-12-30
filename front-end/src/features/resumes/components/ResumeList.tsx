import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import FactCheckOutlined from "@mui/icons-material/FactCheckOutlined";
import FileDownloadOutlined from "@mui/icons-material/FileDownloadOutlined";
import PictureAsPdfOutlined from "@mui/icons-material/PictureAsPdfOutlined";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import { formatDate } from "../../../lib/format/formatDate";
import { formatFileSize } from "../../../lib/format/formatFileSize";
import { RESUME_FORMAT_LABELS } from "../labels";
import type { Resume } from "../types";

type ResumeListProps = {
	resumes: Resume[];
	onDownload: (resume: Resume) => void;
	onDelete: (resume: Resume) => void;
	onViewDetails: (resume: Resume) => void;
	downloadingId: string | null;
};

export function resumeDetails(resume: Resume): string {
	return [
		RESUME_FORMAT_LABELS[resume.fileFormat],
		formatFileSize(resume.sizeBytes),
		`Uploaded ${formatDate(resume.uploadedAt)}`,
	].join(" · ");
}

export function ResumeList({
	resumes,
	onDownload,
	onDelete,
	onViewDetails,
	downloadingId,
}: ResumeListProps) {
	return (
		<List aria-label="Your resumes" disablePadding>
			{resumes.map((resume, index) => (
				<ListItem
					key={resume.id}
					divider={index < resumes.length - 1}
					sx={{ py: 1.5, gap: 1 }}
					secondaryAction={
						<Stack direction="row" spacing={0.5}>
							<Tooltip title="What we extracted">
								<IconButton
									aria-label={`View extracted details of ${resume.fileName}`}
									onClick={() => onViewDetails(resume)}
								>
									<FactCheckOutlined />
								</IconButton>
							</Tooltip>
							<Tooltip title="Download">
								<IconButton
									aria-label={`Download ${resume.fileName}`}
									onClick={() => onDownload(resume)}
									loading={downloadingId === resume.id}
								>
									<FileDownloadOutlined />
								</IconButton>
							</Tooltip>
							<Tooltip title="Delete">
								<IconButton
									aria-label={`Delete ${resume.fileName}`}
									onClick={() => onDelete(resume)}
								>
									<DeleteOutlined />
								</IconButton>
							</Tooltip>
						</Stack>
					}
				>
					<ListItemIcon sx={{ minWidth: 40 }}>
						{resume.fileFormat === "pdf" ? (
							<PictureAsPdfOutlined color="action" />
						) : (
							<DescriptionOutlined color="action" />
						)}
					</ListItemIcon>
					<ListItemText
						primary={resume.fileName}
						secondary={resumeDetails(resume)}
						sx={{ pr: 15, overflowWrap: "anywhere" }}
						slotProps={{ primary: { sx: { fontWeight: 600 } } }}
					/>
				</ListItem>
			))}
		</List>
	);
}
