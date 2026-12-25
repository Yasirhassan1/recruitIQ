/**
 * Hides content visually while keeping it available to screen readers.
 * Sizes are strings on purpose: in MUI's `sx`, a number from 0 to 1 is a
 * fraction, so `width: 1` would mean 100%, not 1px.
 */
export const visuallyHidden = {
	position: "absolute",
	width: "1px",
	height: "1px",
	padding: 0,
	margin: "-1px",
	border: 0,
	overflow: "hidden",
	clip: "rect(0 0 0 0)",
	whiteSpace: "nowrap",
} as const;
