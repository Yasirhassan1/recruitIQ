import { KeyboardCode, type KeyboardCoordinateGetter } from "@dnd-kit/core";
import { describe, expect, it } from "vitest";
import { columnKeyboardCoordinates } from "./columnKeyboardCoordinates";

type Context = Parameters<KeyboardCoordinateGetter>[1]["context"];

const COLUMN_WIDTH = 200;
const CARD_WIDTH = 180;

function rect(left: number, width: number, top = 0) {
	return {
		left,
		width,
		top,
		right: left + width,
		bottom: top + 400,
		height: 400,
	};
}

/** Five columns side by side; `enabled` names those that accept the card. */
function contextFor(enabled: string[], cardLeft: number): Context {
	const stages = ["new", "ai_screened", "shortlisted", "rejected", "hired"];
	const droppableRects = new Map(
		stages.map((stage, index) => [
			stage,
			rect(index * COLUMN_WIDTH, COLUMN_WIDTH),
		]),
	);
	const containers = stages.map((id) => ({
		id,
		disabled: !enabled.includes(id),
	}));
	return {
		collisionRect: {
			...rect(cardLeft, CARD_WIDTH, 40),
			height: 80,
			bottom: 120,
		},
		droppableRects,
		droppableContainers: {
			getEnabled: () => containers.filter((container) => !container.disabled),
		},
	} as unknown as Context;
}

function press(code: string, context: Context) {
	let prevented = false;
	const event = {
		code,
		preventDefault: () => {
			prevented = true;
		},
	} as unknown as KeyboardEvent;
	const result = columnKeyboardCoordinates(event, {
		context,
		active: "card",
		currentCoordinates: { x: 0, y: 0 },
	});
	return { result, prevented };
}

describe("columnKeyboardCoordinates", () => {
	it("jumps right to the next column that accepts the card, skipping others", () => {
		// The card sits in "new"; only "shortlisted" and "rejected" accept it.
		const context = contextFor(["shortlisted", "rejected"], 10);

		const { result, prevented } = press(KeyboardCode.Right, context);

		// Centred in "shortlisted" (400 to 600), keeping its height.
		expect(result).toEqual({ x: 500 - CARD_WIDTH / 2, y: 40 });
		expect(prevented).toBe(true);
	});

	it("jumps left to the nearest accepting column", () => {
		const context = contextFor(["shortlisted", "new"], 810);

		expect(press(KeyboardCode.Left, context).result).toEqual({
			x: 500 - CARD_WIDTH / 2,
			y: 40,
		});
	});

	it("stays put when no accepting column lies that way", () => {
		const context = contextFor(["shortlisted"], 410);

		expect(press(KeyboardCode.Right, context).result).toBeUndefined();
		expect(press(KeyboardCode.Left, context).result).toBeUndefined();
	});

	it("ignores other keys and lets the browser have them", () => {
		const context = contextFor(["shortlisted"], 10);

		const { result, prevented } = press(KeyboardCode.Down, context);

		expect(result).toBeUndefined();
		expect(prevented).toBe(false);
	});
});
