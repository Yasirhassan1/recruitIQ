import { describe, expect, it, vi } from "vitest";
import { tokenStorage } from "./tokenStorage";

describe("tokenStorage", () => {
	it("returns null when no token is stored", () => {
		expect(tokenStorage.get()).toBeNull();
	});

	it("stores, reads and clears the token", () => {
		tokenStorage.set("abc");
		expect(tokenStorage.get()).toBe("abc");

		tokenStorage.clear();
		expect(tokenStorage.get()).toBeNull();
	});

	it("does not throw when storage is unavailable", () => {
		const failure = () => {
			throw new DOMException("denied", "SecurityError");
		};
		vi.spyOn(Storage.prototype, "getItem").mockImplementation(failure);
		vi.spyOn(Storage.prototype, "setItem").mockImplementation(failure);
		vi.spyOn(Storage.prototype, "removeItem").mockImplementation(failure);

		expect(() => tokenStorage.set("abc")).not.toThrow();
		expect(tokenStorage.get()).toBeNull();
		expect(() => tokenStorage.clear()).not.toThrow();
	});
});
