import Chip, { type ChipProps } from "@mui/material/Chip";
import { JOB_STATUS_LABELS } from "../labels";
import type { JobStatus } from "../types";

const STATUS_COLORS: Record<JobStatus, ChipProps["color"]> = {
	draft: "default",
	published: "success",
	closed: "warning",
};

export function JobStatusChip({ status }: { status: JobStatus }) {
	return (
		<Chip
			label={JOB_STATUS_LABELS[status]}
			color={STATUS_COLORS[status]}
			size="small"
			variant="outlined"
			sx={{ fontWeight: 600 }}
		/>
	);
}
