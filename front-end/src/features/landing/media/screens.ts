// Screenshots of the real app, seeded with sample data, in both colour modes.
// Recapture them when the screens they show change.
const FILES = import.meta.glob<string>("../assets/screens/*.webp", {
	eager: true,
	query: "?url",
	import: "default",
});

export type ColorMode = "light" | "dark";

type ScreenSpec = {
	/** File name stem, as in `${file}-${mode}-${width}.webp`. */
	file: string;
	/** Intrinsic size of the largest file, which sets the aspect ratio. */
	width: number;
	height: number;
	/** Widths of the files on disk, smallest first. */
	widths: readonly number[];
};

const PAGE = { width: 1600, height: 1000, widths: [800, 1600] } as const;
const PANEL = { width: 880, widths: [600, 880] } as const;

export const SCREENS = {
	recruiterDashboard: { file: "recruiter-dashboard", ...PAGE },
	applicants: { file: "applicants", ...PAGE },
	board: { file: "board", ...PAGE },
	candidateDashboard: { file: "candidate-dashboard", ...PAGE },
	match: { file: "match", ...PANEL, height: 2000 },
	resume: { file: "resume", ...PANEL, height: 688 },
} as const satisfies Record<string, ScreenSpec>;

export type ScreenName = keyof typeof SCREENS;

export function screenFileUrl(
	name: ScreenName,
	mode: ColorMode,
	width: number,
): string {
	const path = `../assets/screens/${SCREENS[name].file}-${mode}-${width}.webp`;
	const url = FILES[path];
	if (url === undefined) throw new Error(`Missing screenshot ${path}`);
	return url;
}

export function screenSrcSet(name: ScreenName, mode: ColorMode): string {
	return SCREENS[name].widths
		.map((width) => `${screenFileUrl(name, mode, width)} ${width}w`)
		.join(", ");
}
