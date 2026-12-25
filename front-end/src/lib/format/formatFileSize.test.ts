import { describe, expect, it } from "vitest";
import { formatFileSize } from "./formatFileSize";

describe("formatFileSize", () => {
	it.each([
		[0, "0 B"],
		[1023, "1023 B"],
		[1024, "1 KB"],
		[48 * 1024 + 300, "48 KB"],
		[1024 * 1024 - 1, "1024 KB"],
		[1024 * 1024, "1.0 MB"],
		[1.45 * 1024 * 1024, "1.4 MB"],
		[5 * 1024 * 1024, "5.0 MB"],
	])("formats %i bytes as %s", (bytes, expected) => {
		expect(formatFileSize(bytes)).toBe(expected);
	});
});
