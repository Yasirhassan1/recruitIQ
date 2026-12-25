import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import type { ReactNode } from "react";
import { HEADER_HEIGHT } from "./LandingHeader";

type LandingSectionProps = {
	id: string;
	/** Id of the heading that names the section, for assistive technology. */
	labelledBy: string;
	children: ReactNode;
	/** A tinted band, to separate neighbouring sections. */
	tinted?: boolean;
};

export function LandingSection({
	id,
	labelledBy,
	children,
	tinted = false,
}: LandingSectionProps) {
	return (
		<Box
			component="section"
			id={id}
			aria-labelledby={labelledBy}
			sx={{
				py: { xs: 9, md: 14 },
				// Anchored links land below the sticky header.
				scrollMarginTop: HEADER_HEIGHT,
				bgcolor: tinted ? "background.paper" : "transparent",
				borderBlock: tinted ? 1 : 0,
				borderColor: "divider",
			}}
		>
			<Container maxWidth="lg">{children}</Container>
		</Box>
	);
}
