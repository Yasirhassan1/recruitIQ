import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

type ExampleCandidate = {
	name: string;
	initials: string;
	title: string;
	score: number;
};

/** Sample data for the illustration, not real people or results. */
const CANDIDATES: readonly ExampleCandidate[] = [
	{
		name: "Ayesha Raza",
		initials: "AR",
		title: "Frontend Engineer",
		score: 92,
	},
	{ name: "Daniyal Shah", initials: "DS", title: "UI Developer", score: 86 },
	{ name: "Mehwish Ali", initials: "MA", title: "Web Developer", score: 78 },
];

const BREAKDOWN = [
	{ label: "Skills", value: 95 },
	{ label: "Experience", value: 88 },
	{ label: "Education", value: 90 },
] as const;

const MATCHED_SKILLS = ["React", "TypeScript", "Accessibility"] as const;

function ScoreBadge({ score }: { score: number }) {
	return (
		<Box
			sx={(theme) => ({
				minWidth: 44,
				px: 1,
				py: 0.5,
				borderRadius: 1,
				textAlign: "center",
				fontWeight: 700,
				fontSize: 14,
				color: "primary.main",
				bgcolor: `rgba(${theme.vars.palette.primary.mainChannel} / 0.12)`,
			})}
		>
			{score}
		</Box>
	);
}

/**
 * An illustration of a ranked shortlist with an explained score, built from
 * the app's own components so it follows the theme in light and dark mode.
 */
export function ProductPreview() {
	const [top, ...rest] = CANDIDATES;
	if (!top) return null;

	return (
		<Paper
			role="img"
			aria-label="Example: a ranked shortlist for a Senior Frontend Engineer role, with the top candidate's score explained by skills, experience and education."
			variant="outlined"
			sx={(theme) => ({
				p: { xs: 2, sm: 2.5 },
				borderRadius: 3,
				boxShadow: `0 24px 60px -24px rgba(${theme.vars.palette.primary.mainChannel} / 0.35)`,
			})}
		>
			<Stack
				direction="row"
				sx={{ justifyContent: "space-between", alignItems: "center", mb: 2 }}
			>
				<Box sx={{ minWidth: 0 }}>
					<Typography variant="caption" sx={{ color: "text.secondary" }}>
						Ranked shortlist
					</Typography>
					<Typography sx={{ fontWeight: 650 }} noWrap>
						Senior Frontend Engineer
					</Typography>
				</Box>
				<Chip label="Example" size="small" variant="outlined" />
			</Stack>

			<Box
				sx={{
					p: 2,
					borderRadius: 2,
					border: 1,
					borderColor: "primary.main",
					mb: 1.5,
				}}
			>
				<Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
					<Avatar
						sx={{
							bgcolor: "primary.main",
							width: 36,
							height: 36,
							fontSize: 14,
						}}
					>
						{top.initials}
					</Avatar>
					<Box sx={{ flex: 1, minWidth: 0 }}>
						<Typography sx={{ fontWeight: 600, fontSize: 14 }} noWrap>
							{top.name}
						</Typography>
						<Typography variant="caption" sx={{ color: "text.secondary" }}>
							{top.title}
						</Typography>
					</Box>
					<ScoreBadge score={top.score} />
				</Stack>
				<Stack spacing={1.25} sx={{ mt: 2 }}>
					{BREAKDOWN.map((item) => (
						<Box key={item.label}>
							<Stack
								direction="row"
								sx={{ justifyContent: "space-between", mb: 0.5 }}
							>
								<Typography variant="caption" sx={{ color: "text.secondary" }}>
									{item.label}
								</Typography>
								<Typography variant="caption" sx={{ fontWeight: 600 }}>
									{item.value}
								</Typography>
							</Stack>
							<LinearProgress
								variant="determinate"
								value={item.value}
								aria-hidden
								sx={{ height: 6, borderRadius: 3 }}
							/>
						</Box>
					))}
				</Stack>
				<Stack direction="row" sx={{ mt: 2, flexWrap: "wrap", gap: 0.75 }}>
					{MATCHED_SKILLS.map((skill) => (
						<Chip key={skill} label={skill} size="small" />
					))}
				</Stack>
			</Box>

			<Stack spacing={1}>
				{rest.map((candidate) => (
					<Stack
						key={candidate.name}
						direction="row"
						spacing={1.5}
						sx={{
							alignItems: "center",
							p: 1.25,
							borderRadius: 2,
							border: 1,
							borderColor: "divider",
						}}
					>
						<Avatar sx={{ width: 32, height: 32, fontSize: 13 }}>
							{candidate.initials}
						</Avatar>
						<Box sx={{ flex: 1, minWidth: 0 }}>
							<Typography sx={{ fontWeight: 600, fontSize: 14 }} noWrap>
								{candidate.name}
							</Typography>
							<Typography variant="caption" sx={{ color: "text.secondary" }}>
								{candidate.title}
							</Typography>
						</Box>
						<ScoreBadge score={candidate.score} />
					</Stack>
				))}
			</Stack>
		</Paper>
	);
}
