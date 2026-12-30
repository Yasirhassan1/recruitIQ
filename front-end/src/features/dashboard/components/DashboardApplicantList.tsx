import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Link from "@mui/material/Link";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Fragment } from "react";
import { Link as RouterLink } from "react-router";
import { jobApplicantsPath } from "../../../app/paths";
import { formatDate } from "../../../lib/format/formatDate";
import { ApplicantStageChip } from "../../applicants/components/ApplicantStageChip";
import { MatchScore } from "../../screening/components/MatchScore";
import type { DashboardApplicant } from "../types";
import { SectionEmpty } from "./DashboardSection";

const SKELETON_ROWS = 3;

type DashboardApplicantListProps = {
	/** Undefined while loading. */
	applicants: DashboardApplicant[] | undefined;
	label: string;
	emptyMessage: string;
	onViewMatch: (applicant: DashboardApplicant) => void;
	/** Show each applicant's pipeline stage. */
	showStage?: boolean;
};

/** Applicants across the recruiter's jobs, each with their job and AI match. */
export function DashboardApplicantList({
	applicants,
	label,
	emptyMessage,
	onViewMatch,
	showStage = false,
}: DashboardApplicantListProps) {
	if (applicants?.length === 0) {
		return <SectionEmpty>{emptyMessage}</SectionEmpty>;
	}
	return (
		<Box
			component="ul"
			aria-label={label}
			aria-busy={applicants === undefined}
			sx={{ m: 0, p: 0, pb: 1, listStyle: "none" }}
		>
			{applicants
				? applicants.map((applicant, index) => (
						<Fragment key={applicant.id}>
							{index > 0 && <Divider component="li" aria-hidden />}
							<ApplicantRow
								applicant={applicant}
								onViewMatch={onViewMatch}
								showStage={showStage}
							/>
						</Fragment>
					))
				: Array.from({ length: SKELETON_ROWS }, (_, index) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
						<Box component="li" key={index} aria-hidden sx={{ px: 3, py: 1.5 }}>
							<Skeleton width="35%" />
							<Skeleton width="55%" />
						</Box>
					))}
		</Box>
	);
}

type ApplicantRowProps = {
	applicant: DashboardApplicant;
	onViewMatch: (applicant: DashboardApplicant) => void;
	showStage: boolean;
};

function ApplicantRow({
	applicant,
	onViewMatch,
	showStage,
}: ApplicantRowProps) {
	const { candidate, job } = applicant;
	return (
		<Stack
			component="li"
			direction={{ xs: "column", sm: "row" }}
			spacing={{ xs: 1, sm: 2 }}
			sx={{
				px: { xs: 2, sm: 3 },
				py: 1.5,
				justifyContent: "space-between",
				alignItems: { sm: "center" },
			}}
		>
			<Stack spacing={0.25} sx={{ minWidth: 0 }}>
				<Typography
					variant="subtitle2"
					component="h3"
					sx={{ fontWeight: 600, overflowWrap: "anywhere" }}
				>
					{candidate.fullName}
				</Typography>
				<Typography
					variant="body2"
					color="textSecondary"
					sx={{ overflowWrap: "anywhere" }}
				>
					<Link
						component={RouterLink}
						to={jobApplicantsPath(job.id)}
						color="inherit"
						underline="hover"
					>
						{job.title}
					</Link>
					{` · Applied ${formatDate(applicant.appliedAt)}`}
				</Typography>
			</Stack>
			<Stack
				direction="row"
				spacing={1}
				sx={{ alignItems: "center", flexShrink: 0, flexWrap: "wrap" }}
			>
				{showStage && <ApplicantStageChip status={applicant.status} />}
				<MatchScore
					score={applicant.matchScore}
					state={applicant.screening}
					name={candidate.fullName}
					onOpen={() => onViewMatch(applicant)}
				/>
			</Stack>
		</Stack>
	);
}
