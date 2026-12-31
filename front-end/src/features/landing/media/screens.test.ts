import { describe, expect, it } from "vitest";
import {
	SCREENS,
	type ScreenName,
	screenFileUrl,
	screenSrcSet,
} from "./screens";

const NAMES = Object.keys(SCREENS) as ScreenName[];

describe("screens", () => {
	it.each(NAMES)("has every size of %s in both colour modes", (name) => {
		for (const mode of ["light", "dark"] as const) {
			for (const width of SCREENS[name].widths) {
				expect(screenFileUrl(name, mode, width)).toContain(
					`${SCREENS[name].file}-${mode}-${width}.webp`,
				);
			}
		}
	});

	it("lists each file once in the srcset, with its width", () => {
		const entries = screenSrcSet("applicants", "dark").split(", ");

		expect(entries).toHaveLength(2);
		expect(entries[0]).toMatch(/applicants-dark-800\.webp 800w$/);
		expect(entries[1]).toMatch(/applicants-dark-1600\.webp 1600w$/);
	});

	it("refuses a size that was never captured", () => {
		expect(() => screenFileUrl("board", "light", 1234)).toThrow(
			"Missing screenshot",
		);
	});
});
