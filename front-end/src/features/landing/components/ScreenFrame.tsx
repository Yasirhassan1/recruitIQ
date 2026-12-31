import Box from "@mui/material/Box";
import type { ReactNode } from "react";

const DOT_COUNT = 3;

type ScreenFrameProps = {
	children: ReactNode;
	/** Adds a window bar, for screenshots of whole pages. */
	windowBar?: boolean;
};

/** A soft-edged card around a screenshot, optionally dressed as a window. */
export function ScreenFrame({ children, windowBar = false }: ScreenFrameProps) {
	return (
		<Box
			sx={(theme) => ({
				overflow: "hidden",
				borderRadius: { xs: 2, md: 3 },
				border: 1,
				borderColor: "divider",
				bgcolor: "background.paper",
				boxShadow: `0 1px 2px rgba(${theme.vars.palette.common.onBackgroundChannel} / 0.06), 0 24px 64px -24px rgba(${theme.vars.palette.primary.mainChannel} / 0.35)`,
			})}
		>
			{windowBar && (
				<Box
					aria-hidden
					sx={{
						display: "flex",
						gap: 0.75,
						px: 1.75,
						py: 1.25,
						borderBottom: 1,
						borderColor: "divider",
					}}
				>
					{Array.from({ length: DOT_COUNT }, (_, index) => (
						<Box
							// biome-ignore lint/suspicious/noArrayIndexKey: static decoration
							key={index}
							sx={{
								width: 10,
								height: 10,
								borderRadius: "50%",
								bgcolor: "divider",
							}}
						/>
					))}
				</Box>
			)}
			{children}
		</Box>
	);
}
