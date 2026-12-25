import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormLabel from "@mui/material/FormLabel";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import Typography from "@mui/material/Typography";
import { useId, useState } from "react";
import { resumeDetails } from "../../resumes/components/ResumeList";
import type { Resume } from "../../resumes/types";

type ApplyDialogProps = {
	open: boolean;
	jobTitle: string;
	/** Newest first; the newest is chosen by default. */
	resumes: Resume[];
	isSubmitting: boolean;
	onSubmit: (resumeId: string) => void;
	onCancel: () => void;
};

export function ApplyDialog({
	open,
	jobTitle,
	resumes,
	isSubmitting,
	onSubmit,
	onCancel,
}: ApplyDialogProps) {
	const titleId = useId();
	const [chosenId, setChosenId] = useState<string | null>(null);
	// Falls back to the newest resume, also if the chosen one was deleted meanwhile.
	const resumeId =
		resumes.find((resume) => resume.id === chosenId)?.id ?? resumes[0]?.id;

	return (
		<Dialog
			open={open}
			onClose={isSubmitting ? undefined : onCancel}
			aria-labelledby={titleId}
			maxWidth="sm"
			fullWidth
		>
			<DialogTitle id={titleId}>Apply for {jobTitle}?</DialogTitle>
			<DialogContent>
				<DialogContentText sx={{ mb: 2 }}>
					The recruiter will see your name, email address and the resume you
					choose. You can apply to each job once.
				</DialogContentText>
				<FormControl>
					<FormLabel sx={{ mb: 0.5 }}>Resume to send</FormLabel>
					<RadioGroup
						value={resumeId ?? ""}
						onChange={(event) => setChosenId(event.target.value)}
					>
						{resumes.map((resume) => (
							<FormControlLabel
								key={resume.id}
								value={resume.id}
								control={<Radio />}
								sx={{ alignItems: "flex-start", py: 0.5 }}
								label={
									<span>
										<Typography
											component="span"
											sx={{ display: "block", fontWeight: 600 }}
										>
											{resume.fileName}
										</Typography>
										<Typography
											component="span"
											variant="body2"
											color="textSecondary"
										>
											{resumeDetails(resume)}
										</Typography>
									</span>
								}
							/>
						))}
					</RadioGroup>
				</FormControl>
			</DialogContent>
			<DialogActions sx={{ px: 3, pb: 2 }}>
				<Button onClick={onCancel} disabled={isSubmitting} color="inherit">
					Cancel
				</Button>
				<Button
					variant="contained"
					loading={isSubmitting}
					disabled={!resumeId}
					onClick={() => resumeId && onSubmit(resumeId)}
				>
					Submit application
				</Button>
			</DialogActions>
		</Dialog>
	);
}
