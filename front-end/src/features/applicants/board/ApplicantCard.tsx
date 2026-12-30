import { useDraggable } from "@dnd-kit/core";
import DragIndicator from "@mui/icons-material/DragIndicator";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";
import { formatDate } from "../../../lib/format/formatDate";
import { visuallyHidden } from "../../../theme/visuallyHidden";
import { MatchScore } from "../../screening/components/MatchScore";
import { ApplicantRowActions } from "../components/ApplicantRowActions";
import { ResumeDownloadButton } from "../components/ResumeDownloadButton";
import type { Applicant, ApplicantActions } from "../types";
import type { DraggedApplicant } from "./types";

type CardFrameProps = {
	applicant: Applicant;
	handle: ReactNode;
	actions?: ReactNode;
	/** The card lifted under the pointer while dragging. */
	lifted?: boolean;
	/** The original card, left in place while its copy is dragged. */
	placeholder?: boolean;
	busy?: boolean;
	onViewMatch?: () => void;
};

function CardFrame({
	applicant,
	handle,
	actions,
	lifted = false,
	placeholder = false,
	busy = false,
	onViewMatch,
}: CardFrameProps) {
	return (
		<Paper
			variant="outlined"
			aria-busy={busy}
			sx={(theme) => ({
				// Contains the visually hidden "Applied" label, which would otherwise
				// escape the board's scroll area and widen the page.
				position: "relative",
				p: 1.25,
				borderRadius: 2,
				opacity: placeholder ? 0.4 : busy ? 0.6 : 1,
				// A drag that starts on the text must not select it.
				userSelect: "none",
				borderColor: lifted ? "primary.main" : "divider",
				boxShadow: lifted
					? `0 12px 32px -12px rgba(${theme.vars.palette.common.onBackgroundChannel} / 0.35)`
					: "none",
				cursor: lifted ? "grabbing" : "grab",
				transition: "border-color 150ms ease, opacity 150ms ease",
				"&:hover": { borderColor: lifted ? "primary.main" : "text.disabled" },
			})}
		>
			<Stack direction="row" spacing={0.5} sx={{ alignItems: "flex-start" }}>
				{handle}
				<Box sx={{ flex: 1, minWidth: 0, pt: 0.25 }}>
					<Typography
						sx={{ fontWeight: 600, fontSize: 14, overflowWrap: "anywhere" }}
					>
						{applicant.candidate.fullName}
					</Typography>
					<Typography
						variant="body2"
						noWrap
						title={applicant.candidate.email}
						sx={{ color: "text.secondary" }}
					>
						{applicant.candidate.email}
					</Typography>
					<Box sx={{ mt: 0.75 }}>
						<MatchScore
							score={applicant.matchScore}
							state={applicant.screening}
							name={applicant.candidate.fullName}
							onOpen={onViewMatch}
						/>
					</Box>
				</Box>
			</Stack>
			<Stack
				direction="row"
				sx={{
					alignItems: "center",
					justifyContent: "space-between",
					mt: 0.5,
					minHeight: 30,
				}}
			>
				<Typography
					variant="caption"
					sx={{ color: "text.secondary", whiteSpace: "nowrap" }}
				>
					<Box component="span" sx={visuallyHidden}>
						Applied{" "}
					</Box>
					{formatDate(applicant.appliedAt)}
				</Typography>
				{actions && <Stack direction="row">{actions}</Stack>}
			</Stack>
		</Paper>
	);
}

const HANDLE_SX = {
	mt: -0.25,
	ml: -0.75,
	color: "text.secondary",
	cursor: "inherit",
} as const;

type ApplicantCardProps = {
	applicant: Applicant;
	actions: ApplicantActions;
};

/**
 * A draggable applicant card. The whole card can be dragged with a mouse or
 * a finger; keyboard users pick it up from the handle, so pressing Enter on
 * the card's other buttons still just presses them.
 */
export function ApplicantCard({ applicant, actions }: ApplicantCardProps) {
	const name = applicant.candidate.fullName;
	const isPending = actions.pendingApplicantId === applicant.id;
	const canMove = applicant.nextStatuses.length > 0 && !isPending;
	const data: DraggedApplicant = { applicant };
	const { setNodeRef, setActivatorNodeRef, listeners, attributes, isDragging } =
		useDraggable({ id: applicant.id, data, disabled: !canMove });
	const { onKeyDown, ...pointerListeners } = listeners ?? {};

	return (
		<Box
			ref={setNodeRef}
			{...(canMove ? pointerListeners : {})}
			sx={{ touchAction: "manipulation" }}
		>
			<CardFrame
				applicant={applicant}
				placeholder={isDragging}
				busy={isPending}
				onViewMatch={() => actions.onViewMatch(applicant)}
				handle={
					canMove ? (
						<IconButton
							ref={setActivatorNodeRef}
							size="small"
							{...attributes}
							aria-label={`Drag ${name} to another stage`}
							onKeyDown={(event) => onKeyDown?.(event)}
							sx={HANDLE_SX}
						>
							<DragIndicator fontSize="small" />
						</IconButton>
					) : (
						<Box sx={{ width: 28 }} aria-hidden />
					)
				}
				actions={
					<>
						<ResumeDownloadButton
							applicant={applicant}
							onDownload={actions.onDownloadResume}
							isDownloading={actions.downloadingApplicantId === applicant.id}
						/>
						<ApplicantRowActions
							applicant={applicant}
							onMove={actions.onMove}
							disabled={isPending}
						/>
					</>
				}
			/>
		</Box>
	);
}

/** The copy of a card that follows the pointer while dragging. */
export function ApplicantCardPreview({ applicant }: { applicant: Applicant }) {
	return (
		<CardFrame
			applicant={applicant}
			lifted
			handle={
				<Box sx={{ ...HANDLE_SX, p: "5px", display: "flex" }} aria-hidden>
					<DragIndicator fontSize="small" />
				</Box>
			}
		/>
	);
}
