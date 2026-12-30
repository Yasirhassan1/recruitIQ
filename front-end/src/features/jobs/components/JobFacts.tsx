import type { SvgIconComponent } from "@mui/icons-material";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import ScheduleOutlined from "@mui/icons-material/ScheduleOutlined";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import TrendingUpOutlined from "@mui/icons-material/TrendingUpOutlined";
import WorkOutlineOutlined from "@mui/icons-material/WorkOutlineOutlined";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { formatDate } from "../../../lib/format/formatDate";
import { requiredEducationLabel } from "../../screening/labels";
import {
	EMPLOYMENT_TYPE_LABELS,
	experienceLabel,
	WORKPLACE_TYPE_LABELS,
} from "../labels";
import type { PublishedJob } from "../types";

type Fact = { icon: SvgIconComponent; text: string };

function jobFacts(job: PublishedJob): Fact[] {
	const place = [WORKPLACE_TYPE_LABELS[job.workplaceType], job.location]
		.filter(Boolean)
		.join(" · ");
	const experience = experienceLabel(job.minExperienceYears);
	const education = requiredEducationLabel(job.requiredEducation);
	return [
		{
			icon: WorkOutlineOutlined,
			text: EMPLOYMENT_TYPE_LABELS[job.employmentType],
		},
		{ icon: PlaceOutlined, text: place },
		...(experience ? [{ icon: TrendingUpOutlined, text: experience }] : []),
		...(education ? [{ icon: SchoolOutlined, text: education }] : []),
		{ icon: ScheduleOutlined, text: `Posted ${formatDate(job.publishedAt)}` },
	];
}

/** Employment type, place, requirements and posting date, as an inline list. */
export function JobFacts({ job }: { job: PublishedJob }) {
	return (
		<Stack
			component="ul"
			direction="row"
			sx={{
				flexWrap: "wrap",
				columnGap: 2.5,
				rowGap: 0.75,
				m: 0,
				p: 0,
				listStyle: "none",
			}}
		>
			{jobFacts(job).map(({ icon: Icon, text }) => (
				<Typography
					key={text}
					component="li"
					variant="body2"
					color="textSecondary"
					sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}
				>
					<Icon sx={{ fontSize: 18 }} aria-hidden />
					{text}
				</Typography>
			))}
		</Stack>
	);
}
