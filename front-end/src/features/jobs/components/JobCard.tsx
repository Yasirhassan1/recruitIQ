import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Link from "@mui/material/Link";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router";
import { jobDetailsPath } from "../../../app/paths";
import type { PublishedJob } from "../types";
import { JobFacts } from "./JobFacts";
import { SkillChips } from "./SkillChips";

const MAX_CARD_SKILLS = 5;
// Enough for the two clamped lines; avoids putting a 20k description in the DOM.
const SNIPPET_LENGTH = 320;

export function JobCard({ job }: { job: PublishedJob }) {
	return (
		<Card
			component="article"
			sx={{
				position: "relative",
				transition: (theme) => theme.transitions.create("border-color"),
				"&:hover": { borderColor: "primary.main" },
				"&:focus-within": { borderColor: "primary.main" },
			}}
		>
			<CardContent sx={{ p: { xs: 2, sm: 3 } }}>
				<Stack spacing={1.5}>
					<Typography variant="h5" component="h2">
						{/* The link covers the whole card, so the card is one click target
						    but screen readers still hear just the title. */}
						<Link
							component={RouterLink}
							to={jobDetailsPath(job.id)}
							color="inherit"
							underline="none"
							sx={{
								overflowWrap: "anywhere",
								"&::after": { content: '""', position: "absolute", inset: 0 },
								"&:focus-visible": { outline: "none" },
							}}
						>
							{job.title}
						</Link>
					</Typography>
					<JobFacts job={job} />
					<Typography
						variant="body2"
						sx={{
							display: "-webkit-box",
							WebkitLineClamp: 2,
							WebkitBoxOrient: "vertical",
							overflow: "hidden",
						}}
					>
						{job.description.slice(0, SNIPPET_LENGTH)}
					</Typography>
					{job.requiredSkills.length > 0 && (
						<SkillChips skills={job.requiredSkills} max={MAX_CARD_SKILLS} />
					)}
				</Stack>
			</CardContent>
		</Card>
	);
}

export function JobCardSkeleton() {
	return (
		<Card aria-hidden>
			<CardContent sx={{ p: { xs: 2, sm: 3 } }}>
				<Skeleton width="45%" height={32} />
				<Skeleton width="70%" />
				<Skeleton />
				<Skeleton width="85%" />
			</CardContent>
		</Card>
	);
}
