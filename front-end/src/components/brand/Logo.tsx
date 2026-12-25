import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

type LogoProps = {
	/** Use on dark or brand-coloured backgrounds. */
	inverted?: boolean;
};

const MARK_SIZE = 32;

export function Logo({ inverted = false }: LogoProps) {
	return (
		<Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
			<Box
				aria-hidden
				sx={{
					width: MARK_SIZE,
					height: MARK_SIZE,
					borderRadius: 1,
					display: "grid",
					placeItems: "center",
					bgcolor: inverted ? "common.white" : "primary.main",
					color: inverted ? "primary.main" : "primary.contrastText",
					fontWeight: 800,
					fontSize: 14,
					letterSpacing: "-0.04em",
				}}
			>
				IQ
			</Box>
			<Typography
				component="span"
				sx={{
					fontWeight: 700,
					fontSize: 18,
					letterSpacing: "-0.02em",
					color: inverted ? "common.white" : "text.primary",
				}}
			>
				RecruitIQ
			</Typography>
		</Box>
	);
}
