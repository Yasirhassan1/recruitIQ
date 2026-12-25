import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
	it("sends a signed-out visitor to the sign-in page", async () => {
		render(<App />);

		expect(
			await screen.findByRole("heading", { level: 1, name: "Sign in" }),
		).toBeInTheDocument();
		expect(window.location.pathname).toBe("/login");
	});
});
