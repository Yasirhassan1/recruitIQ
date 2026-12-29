import type { Announcements, ScreenReaderInstructions } from "@dnd-kit/core";
import type { ApplicationStatus } from "../../applications/types";
import { RECRUITER_STAGE_LABELS } from "../labels";
import type { DraggedApplicant } from "./types";

export const BOARD_INSTRUCTIONS: ScreenReaderInstructions = {
	draggable:
		"To move this applicant, press Space or Enter. Use the left and right arrow keys to choose a stage, Space or Enter to drop, and Escape to cancel.",
};

function nameOf(data: unknown): string {
	const dragged = (data as { current?: Partial<DraggedApplicant> } | undefined)
		?.current;
	return dragged?.applicant?.candidate.fullName ?? "Applicant";
}

function stageLabel(id: unknown): string {
	return RECRUITER_STAGE_LABELS[id as ApplicationStatus]?.label ?? String(id);
}

/** What screen readers hear while a card is dragged. */
export const boardAnnouncements: Announcements = {
	onDragStart: ({ active }) => {
		const dragged = (active.data.current as DraggedApplicant | undefined)
			?.applicant;
		const targets = (dragged?.nextStatuses ?? []).map(stageLabel).join(", ");
		return `Picked up ${nameOf(active.data)}. Can move to: ${targets}.`;
	},
	onDragOver: ({ active, over }) =>
		over
			? `${nameOf(active.data)} is over ${stageLabel(over.id)}.`
			: `${nameOf(active.data)} is not over a stage it can move to.`,
	onDragEnd: ({ active, over }) =>
		over
			? `${nameOf(active.data)} dropped on ${stageLabel(over.id)}.`
			: `${nameOf(active.data)} was not moved.`,
	onDragCancel: ({ active }) => `Moving ${nameOf(active.data)} was cancelled.`,
};
