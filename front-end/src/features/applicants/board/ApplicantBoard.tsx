import {
	DndContext,
	type DragEndEvent,
	DragOverlay,
	type DragStartEvent,
	KeyboardSensor,
	MouseSensor,
	TouchSensor,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import Box from "@mui/material/Box";
import { useState } from "react";
import {
	APPLICATION_STATUSES,
	type ApplicationStatus,
} from "../../applications/types";
import type {
	Applicant,
	ApplicantActions,
	ApplicantSort,
	StageCounts,
} from "../types";
import { ApplicantCardPreview } from "./ApplicantCard";
import { BoardColumn, type DropState } from "./BoardColumn";
import { BOARD_INSTRUCTIONS, boardAnnouncements } from "./boardAnnouncements";
import { columnKeyboardCoordinates } from "./columnKeyboardCoordinates";
import type { DraggedApplicant } from "./types";

/** A short move tells a drag from a click on the card's buttons. */
const MOUSE_DRAG_DISTANCE_PX = 6;
/** On touch screens a press-and-hold starts a drag; a swipe still scrolls. */
const TOUCH_HOLD_MS = 200;
const TOUCH_TOLERANCE_PX = 8;

type ApplicantBoardProps = {
	jobId: string;
	search: string;
	sort: ApplicantSort;
	counts: StageCounts | undefined;
	actions: ApplicantActions;
};

function dropStateFor(
	stage: ApplicationStatus,
	dragging: Applicant | null,
): DropState {
	if (!dragging) return "idle";
	return dragging.nextStatuses.some((next) => next === stage)
		? "allowed"
		: "blocked";
}

/** The pipeline as columns; drag a card to the stage it should move to. */
export function ApplicantBoard({
	jobId,
	search,
	sort,
	counts,
	actions,
}: ApplicantBoardProps) {
	const [dragging, setDragging] = useState<Applicant | null>(null);
	const sensors = useSensors(
		useSensor(MouseSensor, {
			activationConstraint: { distance: MOUSE_DRAG_DISTANCE_PX },
		}),
		useSensor(TouchSensor, {
			activationConstraint: {
				delay: TOUCH_HOLD_MS,
				tolerance: TOUCH_TOLERANCE_PX,
			},
		}),
		useSensor(KeyboardSensor, { coordinateGetter: columnKeyboardCoordinates }),
	);

	const onDragStart = ({ active }: DragStartEvent) => {
		setDragging(
			(active.data.current as DraggedApplicant | undefined)?.applicant ?? null,
		);
	};

	const onDragEnd = ({ over }: DragEndEvent) => {
		const applicant = dragging;
		setDragging(null);
		const target = applicant?.nextStatuses.find((next) => next === over?.id);
		// Only columns that accept the card can be under it; the check is a backstop.
		if (applicant && target) actions.onMove(applicant, target);
	};

	return (
		<DndContext
			sensors={sensors}
			accessibility={{
				announcements: boardAnnouncements,
				screenReaderInstructions: BOARD_INSTRUCTIONS,
			}}
			onDragStart={onDragStart}
			onDragEnd={onDragEnd}
			onDragCancel={() => setDragging(null)}
		>
			<Box
				role="group"
				aria-label="Hiring pipeline"
				sx={{
					display: "flex",
					gap: 1.5,
					p: 2,
					overflowX: "auto",
					scrollSnapType: { xs: "x mandatory", md: "none" },
					scrollPaddingInline: 16,
				}}
			>
				{APPLICATION_STATUSES.map((stage) => (
					<BoardColumn
						key={stage}
						jobId={jobId}
						stage={stage}
						search={search}
						sort={sort}
						count={counts?.[stage]}
						dropState={dropStateFor(stage, dragging)}
						actions={actions}
					/>
				))}
			</Box>
			<DragOverlay dropAnimation={null}>
				{dragging && <ApplicantCardPreview applicant={dragging} />}
			</DragOverlay>
		</DndContext>
	);
}
