import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { RECRUITER_STAGE_LABELS } from "../../applicants/labels";
import type { StageCounts } from "../../applicants/types";
import { APPLICATION_STATUSES } from "../../applications/types";

const BAR_HEIGHT = 8;

function share(count: number, total: number): number {
	return total === 0 ? 0 : Math.round((count / total) * 100);
}

/**
 * Applicants per pipeline stage, in pipeline order: a name, a bar and a figure
 * per row. One hue, since the stage names already tell the rows apart; the
 * printed figures carry the values, so the bars are hidden from screen readers.
 */
export function StageBreakdown({ counts }: { counts: StageCounts }) {
	return (
		<Stack
			component="ul"
			aria-label="Applicants per stage"
			spacing={2}
			sx={{ m: 0, p: 0, listStyle: "none" }}
		>
			{APPLICATION_STATUSES.map((stage) => {
				const count = counts[stage];
				const percent = share(count, counts.total);
				return (
					<Box component="li" key={stage}>
						<Stack
							direction="row"
							spacing={2}
							sx={{ justifyContent: "space-between", mb: 0.75 }}
						>
							<Typography variant="body2" sx={{ fontWeight: 500 }}>
								{RECRUITER_STAGE_LABELS[stage].label}
							</Typography>
							<Typography
								variant="body2"
								color="textSecondary"
								sx={{ fontVariantNumeric: "tabular-nums" }}
							>
								<Box
									component="span"
									sx={{ color: "text.primary", fontWeight: 600 }}
								>
									{count}
								</Box>
								{` · ${percent}%`}
							</Typography>
						</Stack>
						<Box
							aria-hidden
							sx={{
								height: BAR_HEIGHT,
								borderRadius: BAR_HEIGHT / 2,
								bgcolor: (theme) =>
									`rgba(${theme.vars.palette.primary.mainChannel} / 0.12)`,
								overflow: "hidden",
							}}
						>
							<Box
								data-testid={`stage-bar-${stage}`}
								sx={{
									width: `${percent}%`,
									height: "100%",
									borderRadius: BAR_HEIGHT / 2,
									bgcolor: "primary.main",
									transition: (theme) => theme.transitions.create("width"),
								}}
							/>
						</Box>
					</Box>
				);
			})}
		</Stack>
	);
}
