import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Link from "@mui/material/Link";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import { Fragment } from "react";
import { Link as RouterLink } from "react-router";
import { jobDetailsPath, PATHS } from "../../../app/paths";
import { formatDate } from "../../../lib/format/formatDate";
import { useJobBoardSearch } from "../../jobs/hooks/useJobBoard";
import {
	EMPLOYMENT_TYPE_LABELS,
	WORKPLACE_TYPE_LABELS,
} from "../../jobs/labels";
import type { JobBoardParams, PublishedJob } from "../../jobs/types";
import { DashboardSection, SectionEmpty } from "./DashboardSection";

export const NEWEST_JOBS_PARAMS: JobBoardParams = {
	sort: "-published_at",
	page: 1,
	pageSize: 3,
};

function jobFacts(job: PublishedJob): string {
	return [
		EMPLOYMENT_TYPE_LABELS[job.employmentType],
		WORKPLACE_TYPE_LABELS[job.workplaceType],
		job.location,
	]
		.filter(Boolean)
		.join(" · ");
}

/** The latest published jobs, as a nudge to keep applying. */
export function NewestJobs() {
	const jobsQuery = useJobBoardSearch(NEWEST_JOBS_PARAMS);
	const jobs = jobsQuery.data?.items;

	return (
		<DashboardSection
			title="Newest jobs"
			action={{ label: "Browse all", to: PATHS.jobBoard }}
		>
			{jobsQuery.isError ? (
				<SectionEmpty>We couldn't load the newest jobs.</SectionEmpty>
			) : jobs?.length === 0 ? (
				<SectionEmpty>There are no open jobs right now.</SectionEmpty>
			) : (
				<Box
					component="ul"
					aria-label="Newest jobs"
					aria-busy={jobs === undefined}
					sx={{ m: 0, p: 0, pb: 1, listStyle: "none" }}
				>
					{jobs
						? jobs.map((job, index) => (
								<Fragment key={job.id}>
									{index > 0 && <Divider component="li" aria-hidden />}
									<Box component="li" sx={{ px: { xs: 2, sm: 3 }, py: 1.5 }}>
										<Typography
											variant="subtitle2"
											component="h3"
											sx={{ fontWeight: 600 }}
										>
											<Link
												component={RouterLink}
												to={jobDetailsPath(job.id)}
												color="inherit"
												underline="hover"
												sx={{ overflowWrap: "anywhere" }}
											>
												{job.title}
											</Link>
										</Typography>
										<Typography variant="body2" color="textSecondary">
											{jobFacts(job)}
										</Typography>
										<Typography variant="body2" color="textSecondary">
											Posted {formatDate(job.publishedAt)}
										</Typography>
									</Box>
								</Fragment>
							))
						: [0, 1, 2].map((row) => (
								<Box
									component="li"
									key={row}
									aria-hidden
									sx={{ px: 3, py: 1.5 }}
								>
									<Skeleton width="50%" />
									<Skeleton width="70%" />
								</Box>
							))}
				</Box>
			)}
		</DashboardSection>
	);
}
