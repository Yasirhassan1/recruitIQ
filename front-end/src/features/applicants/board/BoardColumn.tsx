import { useDroppable } from "@dnd-kit/core";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import type { ApplicationStatus } from "../../applications/types";
import { useBoardColumn } from "../hooks/useApplicants";
import { RECRUITER_STAGE_LABELS } from "../labels";
import type { ApplicantActions, ApplicantSort } from "../types";
import { ApplicantCard } from "./ApplicantCard";

const SKELETON_CARDS = 3;
/** Narrow enough for all five stages to fit side by side on a laptop screen. */
const COLUMN_MIN_WIDTH = 200;

/** Where the dragged card stands with this column, if a card is being dragged. */
export type DropState = "idle" | "allowed" | "blocked";

type BoardColumnProps = {
	jobId: string;
	stage: ApplicationStatus;
	search: string;
	sort: ApplicantSort;
	/** The column's total, from the stage counts, shown before cards load. */
	count: number | undefined;
	dropState: DropState;
	actions: ApplicantActions;
};

export function BoardColumn({
	jobId,
	stage,
	search,
	sort,
	count,
	dropState,
	actions,
}: BoardColumnProps) {
	const query = useBoardColumn(jobId, stage, { search, sort });
	const { setNodeRef, isOver } = useDroppable({
		id: stage,
		disabled: dropState !== "allowed",
	});
	const { label, color } = RECRUITER_STAGE_LABELS[stage];
	const headingId = `board-column-${stage}`;
	const applicants = query.data?.pages.flatMap((page) => page.items) ?? [];
	const total = query.data?.pages[0]?.total ?? count;

	return (
		<Box
			component="section"
			aria-labelledby={headingId}
			data-board-column={stage}
			sx={{
				flex: "1 1 0",
				minWidth: COLUMN_MIN_WIDTH,
				display: "flex",
				flexDirection: "column",
				scrollSnapAlign: "start",
			}}
		>
			<Stack
				direction="row"
				spacing={1}
				sx={{ alignItems: "center", px: 0.5, mb: 1.5 }}
			>
				<Box
					aria-hidden
					sx={{
						width: 8,
						height: 8,
						borderRadius: "50%",
						bgcolor: color === "default" ? "text.disabled" : `${color}.main`,
					}}
				/>
				<Typography
					id={headingId}
					component="h2"
					sx={{ fontWeight: 650, fontSize: 14 }}
				>
					{label}
				</Typography>
				<Typography
					component="span"
					aria-label={total === undefined ? undefined : `${total} applicants`}
					sx={{
						px: 0.75,
						borderRadius: 1,
						bgcolor: "action.selected",
						fontSize: 12,
						fontWeight: 600,
						fontVariantNumeric: "tabular-nums",
					}}
				>
					{total ?? "–"}
				</Typography>
			</Stack>
			<Box
				ref={setNodeRef}
				data-drop-state={dropState}
				sx={(theme) => ({
					flex: 1,
					minHeight: 160,
					p: 0.75,
					borderRadius: 2,
					border: 1,
					borderStyle: dropState === "idle" ? "solid" : "dashed",
					borderColor: dropState === "allowed" ? "primary.main" : "divider",
					bgcolor:
						dropState === "allowed" && isOver
							? `rgba(${theme.vars.palette.primary.mainChannel} / 0.12)`
							: dropState === "allowed"
								? `rgba(${theme.vars.palette.primary.mainChannel} / 0.05)`
								: "action.hover",
					opacity: dropState === "blocked" ? 0.55 : 1,
					transition:
						"background-color 150ms ease, opacity 150ms ease, border-color 150ms ease",
				})}
			>
				{query.isPending ? (
					<Stack spacing={1} aria-busy="true" aria-label={`Loading ${label}`}>
						{Array.from({ length: SKELETON_CARDS }, (_, index) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
							<Skeleton key={index} variant="rounded" height={84} />
						))}
					</Stack>
				) : query.isError ? (
					<Alert
						severity="error"
						action={
							<Button
								color="inherit"
								size="small"
								onClick={() => query.refetch()}
							>
								Retry
							</Button>
						}
					>
						{getApiErrorMessage(query.error, `We couldn't load ${label}.`)}
					</Alert>
				) : applicants.length === 0 ? (
					<Typography
						variant="body2"
						sx={{ color: "text.secondary", textAlign: "center", py: 4 }}
					>
						No applicants
					</Typography>
				) : (
					<Stack
						component="ul"
						spacing={1}
						sx={{ listStyle: "none", m: 0, p: 0 }}
					>
						{applicants.map((applicant) => (
							<li key={applicant.id}>
								<ApplicantCard applicant={applicant} actions={actions} />
							</li>
						))}
					</Stack>
				)}
				{query.hasNextPage && (
					<Button
						fullWidth
						size="small"
						onClick={() => query.fetchNextPage()}
						loading={query.isFetchingNextPage}
						sx={{ mt: 1 }}
					>
						Load more
					</Button>
				)}
			</Box>
		</Box>
	);
}
