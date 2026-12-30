import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";
import { EDUCATION_LEVEL_LABELS, yearMonthLabel, yearsLabel } from "../labels";
import type { ResumeProfile } from "../types";

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<Box component="section">
			<Typography variant="overline" color="textSecondary" component="h3">
				{title}
			</Typography>
			<Box sx={{ mt: 0.5 }}>{children}</Box>
		</Box>
	);
}

function Empty({ children }: { children: ReactNode }) {
	return (
		<Typography variant="body2" color="textSecondary">
			{children}
		</Typography>
	);
}

const PLAIN_LIST = { m: 0, p: 0, listStyle: "none" } as const;

/** Skills, jobs and degrees as the parser read them from a resume. */
export function ResumeProfileView({ profile }: { profile: ResumeProfile }) {
	return (
		<Stack spacing={2.5}>
			<Section title="Skills">
				{profile.skills.length > 0 ? (
					<Stack
						component="ul"
						direction="row"
						aria-label="Extracted skills"
						sx={{ ...PLAIN_LIST, flexWrap: "wrap", gap: 0.75 }}
					>
						{profile.skills.map((skill) => (
							<Box component="li" key={skill}>
								<Chip label={skill} size="small" variant="outlined" />
							</Box>
						))}
					</Stack>
				) : (
					<Empty>No skills recognised.</Empty>
				)}
			</Section>

			<Section
				title={`Experience · ${yearsLabel(profile.totalExperienceYears)} in total`}
			>
				{profile.experiences.length > 0 ? (
					<Stack component="ul" spacing={1.25} sx={PLAIN_LIST}>
						{profile.experiences.map((job) => (
							<Box
								component="li"
								key={`${job.start}-${job.title}-${job.organization}`}
							>
								<Typography sx={{ fontWeight: 600, fontSize: 14 }}>
									{job.title ?? "Untitled role"}
								</Typography>
								<Typography variant="body2" color="textSecondary">
									{[
										job.organization,
										`${yearMonthLabel(job.start)} – ${yearMonthLabel(job.end)}`,
									]
										.filter(Boolean)
										.join(" · ")}
								</Typography>
							</Box>
						))}
					</Stack>
				) : (
					<Empty>No dated work experience recognised.</Empty>
				)}
			</Section>

			<Section title="Education">
				{profile.education.length > 0 ? (
					<Stack component="ul" spacing={1.25} sx={PLAIN_LIST}>
						{profile.education.map((degree) => (
							<Box
								component="li"
								key={`${degree.level}-${degree.field}-${degree.institution}`}
							>
								<Typography sx={{ fontWeight: 600, fontSize: 14 }}>
									{[EDUCATION_LEVEL_LABELS[degree.level], degree.field]
										.filter(Boolean)
										.join(", ")}
								</Typography>
								{degree.institution && (
									<Typography variant="body2" color="textSecondary">
										{degree.institution}
									</Typography>
								)}
							</Box>
						))}
					</Stack>
				) : (
					<Empty>No degrees recognised.</Empty>
				)}
			</Section>
		</Stack>
	);
}
