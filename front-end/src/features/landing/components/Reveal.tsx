import Box from "@mui/material/Box";
import type { ReactNode } from "react";
import { useInView } from "../hooks/useInView";

const DURATION_MS = 600;

type RevealProps = {
	children: ReactNode;
	/** Staggers items in a row, in milliseconds. */
	delay?: number;
};

/** Fades content up as it scrolls into view. Off for reduced motion. */
export function Reveal({ children, delay = 0 }: RevealProps) {
	const [ref, inView] = useInView<HTMLDivElement>();

	return (
		<Box
			ref={ref}
			data-revealed={inView}
			sx={{
				height: "100%",
				opacity: inView ? 1 : 0,
				transform: inView ? "none" : "translateY(16px)",
				transition: `opacity ${DURATION_MS}ms ease, transform ${DURATION_MS}ms ease`,
				transitionDelay: `${delay}ms`,
				"@media (prefers-reduced-motion: reduce)": {
					opacity: 1,
					transform: "none",
					transition: "none",
				},
			}}
		>
			{children}
		</Box>
	);
}
