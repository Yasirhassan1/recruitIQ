import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";

type SkillChipsProps = {
	skills: readonly string[];
	/** Show at most this many, then a "+N more" chip. */
	max?: number;
};

export function SkillChips({ skills, max = skills.length }: SkillChipsProps) {
	const shown = skills.slice(0, max);
	const hidden = skills.length - shown.length;
	return (
		<Stack
			component="ul"
			direction="row"
			aria-label="Required skills"
			sx={{ flexWrap: "wrap", gap: 1, m: 0, p: 0, listStyle: "none" }}
		>
			{shown.map((skill) => (
				<li key={skill}>
					<Chip label={skill} size="small" />
				</li>
			))}
			{hidden > 0 && (
				<li>
					<Chip label={`+${hidden} more`} size="small" variant="outlined" />
				</li>
			)}
		</Stack>
	);
}
