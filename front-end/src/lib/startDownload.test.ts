import { afterEach, describe, expect, it, vi } from "vitest";
import { startDownload } from "./startDownload";

describe("startDownload", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("clicks a temporary link to the file, then removes it", () => {
		const clicks: HTMLAnchorElement[] = [];
		vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
			this: HTMLAnchorElement,
		) {
			clicks.push(this);
			expect(this.isConnected).toBe(true);
		});
		const url =
			"https://storage.test/object/sign/cv.pdf?token=t&download=cv.pdf";

		startDownload(url);

		expect(clicks).toHaveLength(1);
		expect(clicks[0]?.getAttribute("href")).toBe(url);
		expect(clicks[0]?.rel).toBe("noopener noreferrer");
		expect(clicks[0]?.isConnected).toBe(false);
	});
});
