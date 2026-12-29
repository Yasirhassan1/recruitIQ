import type { Active, Over } from "@dnd-kit/core";
import { describe, expect, it } from "vitest";
import { toApplicant } from "../api/applicantsApi";
import { makeApplicantDto } from "../test/applicantFixtures";
import { boardAnnouncements } from "./boardAnnouncements";

const applicant = toApplicant(makeApplicantDto({ fullName: "Zara Ali" }));
const active = {
	id: applicant.id,
	data: { current: { applicant } },
} as unknown as Active;
const over = (id: string) => ({ id }) as unknown as Over;

describe("boardAnnouncements", () => {
	it("says who was picked up and where they can go", () => {
		expect(boardAnnouncements.onDragStart({ active })).toBe(
			"Picked up Zara Ali. Can move to: Shortlisted, Rejected.",
		);
	});

	it("names the stage under the card, or says there is none", () => {
		expect(
			boardAnnouncements.onDragOver?.({ active, over: over("shortlisted") }),
		).toBe("Zara Ali is over Shortlisted.");
		expect(boardAnnouncements.onDragOver?.({ active, over: null })).toBe(
			"Zara Ali is not over a stage it can move to.",
		);
	});

	it("reports the drop and a cancelled drag", () => {
		expect(
			boardAnnouncements.onDragEnd({ active, over: over("rejected") }),
		).toBe("Zara Ali dropped on Rejected.");
		expect(boardAnnouncements.onDragEnd({ active, over: null })).toBe(
			"Zara Ali was not moved.",
		);
		expect(boardAnnouncements.onDragCancel({ active, over: null })).toBe(
			"Moving Zara Ali was cancelled.",
		);
	});
});
