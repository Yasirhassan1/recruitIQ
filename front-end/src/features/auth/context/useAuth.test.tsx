import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getFirstName } from "../../dashboard/getFirstName";
import { useAuth, useCurrentUser } from "./useAuth";

describe("useAuth", () => {
	it("throws a clear error outside <AuthProvider>", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});

		expect(() => renderHook(() => useAuth())).toThrow(
			"useAuth must be used inside <AuthProvider>",
		);
		expect(() => renderHook(() => useCurrentUser())).toThrow(
			"useAuth must be used inside <AuthProvider>",
		);
	});
});

describe("getFirstName", () => {
	it.each([
		["Jane Doe", "Jane"],
		["  Jane  ", "Jane"],
		["", ""],
	])("%j -> %j", (name, first) => {
		expect(getFirstName(name)).toBe(first);
	});
});
