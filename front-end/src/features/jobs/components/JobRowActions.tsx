import MoreVert from "@mui/icons-material/MoreVert";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { useState } from "react";
import { Link as RouterLink } from "react-router";
import { jobApplicantsPath, jobEditPath } from "../../../app/paths";
import { canClose, canPublish, publishLabel } from "../jobActions";
import type { Job } from "../types";

type JobRowActionsProps = {
	job: Job;
	onPublish: (job: Job) => void;
	onClose: (job: Job) => void;
	disabled: boolean;
};

export function JobRowActions({
	job,
	onPublish,
	onClose,
	disabled,
}: JobRowActionsProps) {
	const [anchor, setAnchor] = useState<HTMLElement | null>(null);
	const closeMenu = () => setAnchor(null);
	const run = (action: (job: Job) => void) => () => {
		closeMenu();
		action(job);
	};

	return (
		<>
			<IconButton
				aria-label={`Actions for ${job.title}`}
				onClick={(event) => setAnchor(event.currentTarget)}
				disabled={disabled}
				size="small"
			>
				<MoreVert fontSize="small" />
			</IconButton>
			<Menu
				anchorEl={anchor}
				open={anchor !== null}
				onClose={closeMenu}
				anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
				transformOrigin={{ vertical: "top", horizontal: "right" }}
			>
				<MenuItem
					component={RouterLink}
					to={jobEditPath(job.id)}
					onClick={closeMenu}
				>
					Edit
				</MenuItem>
				<MenuItem
					component={RouterLink}
					to={jobApplicantsPath(job.id)}
					onClick={closeMenu}
				>
					View applicants
				</MenuItem>
				{canPublish(job.status) && (
					<MenuItem onClick={run(onPublish)}>
						{publishLabel(job.status)}
					</MenuItem>
				)}
				{canClose(job.status) && (
					<MenuItem onClick={run(onClose)} sx={{ color: "error.main" }}>
						Close
					</MenuItem>
				)}
			</Menu>
		</>
	);
}
