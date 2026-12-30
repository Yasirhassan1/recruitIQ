import { describe, expect, it } from "vitest";
import {
	FAIR_MATCH_MIN,
	matchTone,
	requiredEducationLabel,
	STRONG_MATCH_MIN,
	yearMonthLabel,
	yearsLabel,
} from "./labels";

describe("requiredEducationLabel", () => {
	it("describes a minimum, with no requirement as null", () => {
		expect(requiredEducationLabel(null)).toBeNull();
		expect(requiredEducationLabel("bachelor")).toBe(
			"Bachelor's degree or higher",
		);
		expect(requiredEducationLabel("doctorate")).toBe("Doctorate");
	});
});

describe("matchTone", () => {
	it("bands scores into strong, fair and weak", () => {
		expect(matchTone(100)).toBe("success");
		expect(matchTone(STRONG_MATCH_MIN)).toBe("success");
		expect(matchTone(STRONG_MATCH_MIN - 1)).toBe("warning");
		expect(matchTone(FAIR_MATCH_MIN)).toBe("warning");
		expect(matchTone(FAIR_MATCH_MIN - 1)).toBe("error");
		expect(matchTone(0)).toBe("error");
	});
});

describe("yearsLabel", () => {
	it("rounds to one decimal and agrees in number", () => {
		expect(yearsLabel(1)).toBe("1 year");
		expect(yearsLabel(3.46)).toBe("3.5 years");
		expect(yearsLabel(0)).toBe("0 years");
	});
});

describe("yearMonthLabel", () => {
	it("formats a month, with null as the present", () => {
		expect(yearMonthLabel("2020-01")).toBe("Jan 2020");
		expect(yearMonthLabel("2023-12")).toBe("Dec 2023");
		expect(yearMonthLabel(null)).toBe("Present");
	});
});
