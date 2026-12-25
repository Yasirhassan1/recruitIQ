import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("App", () => {
	it("shows a signed-out visitor the landing page", async () => {
		render(<App />);

		expect(
			await screen.findByRole("heading", {
				level: 1,
				name: /hire on evidence/i,
			}),
		).toBeInTheDocument();
		expect(window.location.pathname).toBe("/");
	});
});
