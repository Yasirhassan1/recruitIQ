import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import {
	EDUCATION_LEVEL_LABELS,
	matchTone,
	SCORE_PART_DESCRIPTIONS,
	SCORE_PART_LABELS,
	yearsLabel,
} from "../labels";
import {
	type ApplicationScore,
	SCORE_PARTS,
	type ScoreExplanation,
	type ScorePart,
} from "../types";

function percent(weight: number): string {
	return `${Math.round(weight * 100)}%`;
}

/** The facts behind one part, in words. */
function partDetail(part: ScorePart, explanation: ScoreExplanation): string {
	const {
		candidateYears,
		requiredYears,
		candidateEducation,
		requiredEducation,
	} = explanation;
	switch (part) {
		case "skills":
			return `${explanation.matchedSkills.length} of ${
				explanation.matchedSkills.length + explanation.missingSkills.length
			} required skills`;
		case "experience":
			return `${yearsLabel(candidateYears ?? 0)} found; ${
				requiredYears === null ? "none" : yearsLabel(requiredYears)
			} required`;
		case "education":
			return `${
				candidateEducation
					? EDUCATION_LEVEL_LABELS[candidateEducation]
					: "No degree found"
			}; ${
				requiredEducation
					? `${EDUCATION_LEVEL_LABELS[requiredEducation]} required`
					: "none required"
			}`;
		case "semantic":
			return SCORE_PART_DESCRIPTIONS.semantic;
	}
}

function PartRow({
	part,
	value,
	weight,
	explanation,
}: {
	part: ScorePart;
	value: number;
	weight: number;
	explanation: ScoreExplanation;
}) {
	const label = SCORE_PART_LABELS[part];
	return (
		<Box component="li">
			<Stack
				direction="row"
				sx={{ alignItems: "baseline", justifyContent: "space-between", gap: 1 }}
			>
				<Typography sx={{ fontWeight: 600, fontSize: 14 }}>
					{label}
					<Typography
						component="span"
						variant="caption"
						color="textSecondary"
						sx={{ ml: 1 }}
					>
						{percent(weight)} of score
					</Typography>
				</Typography>
				<Typography
					sx={{
						fontWeight: 600,
						fontSize: 14,
						fontVariantNumeric: "tabular-nums",
					}}
				>
					{value}
				</Typography>
			</Stack>
			<LinearProgress
				variant="determinate"
				value={value}
				color={matchTone(value)}
				aria-label={`${label}: ${value} out of 100`}
				sx={{ my: 0.75, height: 6, borderRadius: 3 }}
			/>
			<Typography variant="caption" color="textSecondary">
				{partDetail(part, explanation)}
			</Typography>
		</Box>
	);
}

function SkillList({
	title,
	skills,
	color,
}: {
	title: string;
	skills: string[];
	color: "success" | "default";
}) {
	if (skills.length === 0) return null;
	return (
		<Box>
			<Typography variant="overline" color="textSecondary">
				{title}
			</Typography>
			<Stack
				component="ul"
				direction="row"
				aria-label={title}
				sx={{
					flexWrap: "wrap",
					gap: 0.75,
					m: 0,
					mt: 0.5,
					p: 0,
					listStyle: "none",
				}}
			>
				{skills.map((skill) => (
					<Box component="li" key={skill}>
						<Chip
							label={skill}
							size="small"
							color={color}
							variant={color === "default" ? "outlined" : "filled"}
						/>
					</Box>
				))}
			</Stack>
		</Box>
	);
}

/** The overall match, each part that makes it up, and the skills behind it. */
export function ScoreBreakdown({ score }: { score: ApplicationScore }) {
	const tone = matchTone(score.overall);
	const parts = SCORE_PARTS.flatMap((part) => {
		const value = score.parts[part];
		const weight = score.weights[part];
		return value === null || weight === null ? [] : [{ part, value, weight }];
	});
	const leftOut = SCORE_PARTS.filter((part) => score.parts[part] === null);

	return (
		<Stack spacing={3}>
			<Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
				<Box
					sx={{
						display: "grid",
						placeItems: "center",
						width: 72,
						height: 72,
						borderRadius: "50%",
						border: 4,
						borderColor: `${tone}.main`,
						flexShrink: 0,
					}}
				>
					<Typography
						component="span"
						sx={{
							fontSize: 24,
							fontWeight: 700,
							fontVariantNumeric: "tabular-nums",
						}}
					>
						{score.overall}
					</Typography>
				</Box>
				<Box>
					<Typography sx={{ fontWeight: 600 }}>Overall match</Typography>
					<Typography variant="body2" color="textSecondary">
						A weighted average of the parts below, out of 100. Use it to
						prioritise; the decision stays yours.
					</Typography>
				</Box>
			</Stack>

			<Stack component="ul" spacing={2} sx={{ m: 0, p: 0, listStyle: "none" }}>
				{parts.map(({ part, value, weight }) => (
					<PartRow
						key={part}
						part={part}
						value={value}
						weight={weight}
						explanation={score.explanation}
					/>
				))}
			</Stack>
			{leftOut.length > 0 && (
				<Typography variant="caption" color="textSecondary">
					Not scored, because the job sets no requirement:{" "}
					{leftOut.map((part) => SCORE_PART_LABELS[part]).join(", ")}.
				</Typography>
			)}

			<SkillList
				title="Matched skills"
				skills={score.explanation.matchedSkills}
				color="success"
			/>
			<SkillList
				title="Missing skills"
				skills={score.explanation.missingSkills}
				color="default"
			/>
		</Stack>
	);
}
