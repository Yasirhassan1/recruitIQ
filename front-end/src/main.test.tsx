import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// main.tsx's only job is mounting <App />; App itself is covered by App.test.tsx.
// A stub keeps this test from re-importing the whole UI after resetModules.
vi.mock("./App", () => ({ default: () => <h1>App mounted</h1> }));

describe("main entry point", () => {
	beforeEach(() => {
		vi.resetModules();
		document.body.innerHTML = "";
	});

	afterEach(() => {
		document.body.innerHTML = "";
	});

	it("mounts the app into #root", async () => {
		const root = document.createElement("div");
		root.id = "root";
		document.body.appendChild(root);

		await import("./main");

		expect(
			await screen.findByRole("heading", { name: "App mounted" }),
		).toBeInTheDocument();
		expect(root).toContainElement(screen.getByRole("heading"));
	});

	it("throws a clear error when #root is missing", async () => {
		await expect(import("./main")).rejects.toThrow("Root not found");
	});
});
