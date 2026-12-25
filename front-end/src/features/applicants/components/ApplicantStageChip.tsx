import Chip from "@mui/material/Chip";
import type { ApplicationStatus } from "../../applications/types";
import { RECRUITER_STAGE_LABELS } from "../labels";

export function ApplicantStageChip({ status }: { status: ApplicationStatus }) {
	const { label, color } = RECRUITER_STAGE_LABELS[status];
	return (
		<Chip
			label={label}
			color={color}
			size="small"
			variant="outlined"
			sx={{ fontWeight: 600 }}
		/>
	);
}
