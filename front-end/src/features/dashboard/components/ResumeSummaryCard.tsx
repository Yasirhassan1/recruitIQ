import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router";
import { PATHS } from "../../../app/paths";
import type { CandidateDashboard } from "../types";
import { DashboardSection } from "./DashboardSection";

type ResumeSummaryCardProps = {
	/** Undefined while loading. */
	resumes: CandidateDashboard["resumes"] | undefined;
};

export function ResumeSummaryCard({ resumes }: ResumeSummaryCardProps) {
	const hasResume = resumes !== undefined && resumes.count > 0;
	return (
		<DashboardSection
			title="Your resumes"
			action={hasResume ? { label: "Manage", to: PATHS.resumes } : undefined}
		>
			<Box sx={{ px: { xs: 2, sm: 3 }, pt: 1, pb: 3 }}>
				{resumes === undefined ? (
					<Box aria-hidden>
						<Skeleton width="50%" />
						<Skeleton width="80%" />
					</Box>
				) : hasResume ? (
					<>
						<Typography sx={{ fontWeight: 600 }}>
							{resumes.count} of {resumes.limit} uploaded
						</Typography>
						<Typography variant="body2" color="textSecondary">
							When you apply, you choose which resume the recruiter sees.
						</Typography>
					</>
				) : (
					<>
						<Typography color="textSecondary" sx={{ mb: 2 }}>
							Upload a resume to start applying. PDF or Word, up to 5 MB.
						</Typography>
						<Button
							component={RouterLink}
							to={PATHS.resumes}
							variant="contained"
						>
							Upload a resume
						</Button>
					</>
				)}
			</Box>
		</DashboardSection>
	);
}
