import Chip from "@mui/material/Chip";
import { CANDIDATE_STAGE_COPY } from "../labels";
import type { ApplicationStatus } from "../types";

export function ApplicationStatusChip({
	status,
}: {
	status: ApplicationStatus;
}) {
	const { label, color } = CANDIDATE_STAGE_COPY[status];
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
