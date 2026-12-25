import { describe, expect, it } from "vitest";
import { readOneOf, readPositiveInt, writeParam } from "./searchParams";

describe("readOneOf", () => {
	const options = ["a", "b"] as const;

	it("returns the value only when it is one of the options", () => {
		expect(readOneOf(options, "b")).toBe("b");
		expect(readOneOf(options, "c")).toBeUndefined();
		expect(readOneOf(options, null)).toBeUndefined();
	});
});

describe("readPositiveInt", () => {
	it.each([
		["1", 1],
		["25", 25],
		["0", undefined],
		["-2", undefined],
		["1.5", undefined],
		["abc", undefined],
		[null, undefined],
	])("reads %s as %s", (value, expected) => {
		expect(readPositiveInt(value)).toBe(expected);
	});
});

describe("writeParam", () => {
	it("sets a value, and removes empty values and defaults", () => {
		const params = new URLSearchParams("keep=1&q=old&page=3");

		writeParam(params, "q", "new");
		writeParam(params, "page", 1, "1");
		writeParam(params, "status", undefined);
		writeParam(params, "type", "");

		expect(params.toString()).toBe("keep=1&q=new");
	});
});
