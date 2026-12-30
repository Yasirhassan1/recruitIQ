import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MatchScore } from "./MatchScore";

describe("MatchScore", () => {
	it("is a button that opens the explanation when given one", async () => {
		const onOpen = vi.fn();
		render(
			<MatchScore
				score={82}
				state="complete"
				name="Cara Khan"
				onOpen={onOpen}
			/>,
		);

		await userEvent.click(
			screen.getByRole("button", { name: "82% match for Cara Khan. Show why" }),
		);

		expect(onOpen).toHaveBeenCalledOnce();
	});

	it("is plain text without one", () => {
		render(<MatchScore score={82} state="complete" name="Cara Khan" />);

		expect(screen.getByText("82% match")).toBeVisible();
		expect(screen.queryByRole("button")).toBeNull();
	});

	it.each([
		["in_progress", "Screening"],
		["failed", "Not scored"],
		["unavailable", "No resume"],
	] as const)("shows %s without a score as %s", (state, text) => {
		render(<MatchScore score={null} state={state} name="Cara Khan" />);

		expect(screen.getByText(text)).toBeVisible();
		expect(screen.queryByRole("button")).toBeNull();
	});
});
