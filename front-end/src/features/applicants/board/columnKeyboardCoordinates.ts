import { KeyboardCode, type KeyboardCoordinateGetter } from "@dnd-kit/core";

/**
 * Arrow keys jump a dragged card straight to the next column that accepts
 * it, instead of nudging it a few pixels at a time. Columns that do not
 * accept the card are disabled, so they are skipped. Other keys do nothing.
 */
export const columnKeyboardCoordinates: KeyboardCoordinateGetter = (
	event,
	{ context: { collisionRect, droppableRects, droppableContainers } },
) => {
	const direction =
		event.code === KeyboardCode.Right
			? 1
			: event.code === KeyboardCode.Left
				? -1
				: 0;
	if (!direction || !collisionRect) return undefined;
	event.preventDefault();

	const center = collisionRect.left + collisionRect.width / 2;
	const columns = droppableContainers
		.getEnabled()
		.map((container) => droppableRects.get(container.id))
		.filter((rect) => rect !== undefined)
		.map((rect) => ({ rect, center: rect.left + rect.width / 2 }))
		.filter((column) => (column.center - center) * direction > 1)
		.sort((a, b) => (a.center - b.center) * direction);

	const target = columns[0];
	if (!target) return undefined;
	return {
		x: target.center - collisionRect.width / 2,
		y: Math.max(collisionRect.top, target.rect.top),
	};
};
