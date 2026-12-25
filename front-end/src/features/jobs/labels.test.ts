import { describe, expect, it } from "vitest";
import { experienceLabel } from "./labels";

describe("experienceLabel", () => {
	it.each([
		[null, null],
		[0, "No experience required"],
		[1, "1+ year experience"],
		[5, "5+ years experience"],
	])("labels %s years as %s", (years, label) => {
		expect(experienceLabel(years)).toBe(label);
	});
});
