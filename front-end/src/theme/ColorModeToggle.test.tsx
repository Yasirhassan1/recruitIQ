import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "../test/renderWithProviders";
import { ColorModeToggle } from "./ColorModeToggle";

describe("ColorModeToggle", () => {
	it("follows the system (light) by default and switches to dark and back", async () => {
		const { user } = renderWithProviders(<ColorModeToggle />);

		await user.click(
			screen.getByRole("button", { name: "Switch to dark mode" }),
		);

		expect(document.documentElement).toHaveClass("dark");
		await user.click(
			screen.getByRole("button", { name: "Switch to light mode" }),
		);
		expect(document.documentElement).toHaveClass("light");
	});

	it("remembers the chosen mode across reloads", async () => {
		const first = renderWithProviders(<ColorModeToggle />);
		await first.user.click(
			screen.getByRole("button", { name: "Switch to dark mode" }),
		);
		first.unmount();

		renderWithProviders(<ColorModeToggle />);

		expect(
			screen.getByRole("button", { name: "Switch to light mode" }),
		).toBeInTheDocument();
	});
});
