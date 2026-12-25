import Box from "@mui/material/Box";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { visuallyHidden } from "./visuallyHidden";

describe("visuallyHidden", () => {
	it("shrinks content to a single pixel, never to its container's size", () => {
		render(
			<Box sx={{ position: "relative", width: 800, height: 600 }}>
				<Box sx={visuallyHidden}>Actions</Box>
			</Box>,
		);

		expect(screen.getByText("Actions")).toHaveStyle({
			position: "absolute",
			width: "1px",
			height: "1px",
			overflow: "hidden",
		});
	});
});
