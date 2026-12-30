import ErrorOutlineOutlined from "@mui/icons-material/ErrorOutlineOutlined";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import CircularProgress from "@mui/material/CircularProgress";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { matchTone } from "../labels";
import type { ScreeningState } from "../types";

type MatchScoreProps = {
	score: number | null;
	state: ScreeningState;
	/** The candidate's name, for the button's accessible label. */
	name: string;
	/** Opens the explanation. Without it the score is shown as plain text. */
	onOpen?: () => void;
};

const PILL_SX = {
	display: "inline-flex",
	alignItems: "center",
	gap: 0.75,
	px: 1,
	height: 26,
	borderRadius: 13,
	border: 1,
	whiteSpace: "nowrap",
	fontSize: 13,
	fontWeight: 600,
	fontVariantNumeric: "tabular-nums",
} as const;

/** An applicant's AI match, compact enough for a table cell or a card. */
export function MatchScore({ score, state, name, onOpen }: MatchScoreProps) {
	if (state === "unavailable") {
		return (
			<Typography variant="body2" color="textSecondary">
				No resume
			</Typography>
		);
	}
	if (score === null) {
		const failed = state === "failed";
		const pill = (
			<Box
				component="span"
				sx={{
					...PILL_SX,
					borderColor: "divider",
					color: "text.secondary",
					fontWeight: 500,
				}}
			>
				{failed ? (
					<ErrorOutlineOutlined sx={{ fontSize: 16 }} aria-hidden />
				) : (
					<CircularProgress size={12} thickness={5} color="inherit" />
				)}
				{failed ? "Not scored" : "Screening"}
			</Box>
		);
		return failed ? (
			<Tooltip title="This resume couldn't be screened automatically.">
				{pill}
			</Tooltip>
		) : (
			pill
		);
	}

	const tone = matchTone(score);
	const content = (
		<>
			<Box
				component="span"
				sx={{
					width: 8,
					height: 8,
					borderRadius: "50%",
					bgcolor: `${tone}.main`,
				}}
				aria-hidden
			/>
			{score}% match
		</>
	);
	const toneSx = {
		...PILL_SX,
		borderColor: `${tone}.main`,
		color: `${tone}.main`,
	};
	if (!onOpen) {
		return (
			<Box component="span" sx={toneSx}>
				{content}
			</Box>
		);
	}
	return (
		<ButtonBase
			onClick={onOpen}
			aria-label={`${score}% match for ${name}. Show why`}
			sx={{
				...toneSx,
				transition: "background-color 150ms ease",
				"&:hover": { bgcolor: "action.hover" },
				"&.Mui-focusVisible": { outline: 2, outlineColor: `${tone}.main` },
			}}
		>
			{content}
		</ButtonBase>
	);
}
