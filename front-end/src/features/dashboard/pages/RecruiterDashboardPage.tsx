import AddOutlined from "@mui/icons-material/AddOutlined";
import CheckCircleOutlined from "@mui/icons-material/CheckCircleOutlined";
import PeopleAltOutlined from "@mui/icons-material/PeopleAltOutlined";
import StarBorderOutlined from "@mui/icons-material/StarBorderOutlined";
import WorkOutlineOutlined from "@mui/icons-material/WorkOutlineOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import { useState } from "react";
import { Link as RouterLink } from "react-router";
import { PATHS } from "../../../app/paths";
import { PageHeader } from "../../../components/layout/PageHeader";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import { ApplicantMatchDrawer } from "../../applicants/components/ApplicantMatchDrawer";
import { useCurrentUser } from "../../auth/context/useAuth";
import { DashboardApplicantList } from "../components/DashboardApplicantList";
import { DashboardSection, SectionEmpty } from "../components/DashboardSection";
import { StageBreakdown } from "../components/StageBreakdown";
import { StatCard } from "../components/StatCard";
import { getFirstName } from "../getFirstName";
import { useRecruiterDashboard } from "../hooks/useDashboard";
import type { DashboardApplicant, JobCounts } from "../types";

const STAGE_ROWS = 5;

function otherJobsCaption(jobs: JobCounts | undefined): string | undefined {
	if (!jobs) return undefined;
	return `${jobs.draft} draft · ${jobs.closed} closed`;
}

export function RecruiterDashboardPage() {
	const user = useCurrentUser();
	const dashboardQuery = useRecruiterDashboard();
	const [matchApplicant, setMatchApplicant] =
		useState<DashboardApplicant | null>(null);
	const dashboard = dashboardQuery.data;

	return (
		<>
			<PageHeader
				title={`Welcome back, ${getFirstName(user.fullName)}`}
				description="Your jobs, applicants and shortlisted candidates."
				actions={
					<Button
						component={RouterLink}
						to={PATHS.newJob}
						variant="contained"
						startIcon={<AddOutlined />}
					>
						Post a job
					</Button>
				}
			/>
			{dashboardQuery.isError ? (
				<Alert
					severity="error"
					action={
						<Button
							color="inherit"
							size="small"
							onClick={() => dashboardQuery.refetch()}
						>
							Retry
						</Button>
					}
				>
					{getApiErrorMessage(
						dashboardQuery.error,
						"We couldn't load your dashboard.",
					)}
				</Alert>
			) : (
				<Stack spacing={3}>
					<Box
						sx={{
							display: "grid",
							gap: 2,
							gridTemplateColumns: {
								xs: "repeat(2, minmax(0, 1fr))",
								lg: "repeat(4, minmax(0, 1fr))",
							},
						}}
					>
						<StatCard
							label="Open jobs"
							value={dashboard?.jobs.published}
							caption={otherJobsCaption(dashboard?.jobs)}
							icon={<WorkOutlineOutlined />}
						/>
						<StatCard
							label="Applicants"
							value={dashboard?.pipeline.total}
							caption="Across all your jobs"
							icon={<PeopleAltOutlined />}
						/>
						<StatCard
							label="Shortlisted"
							value={dashboard?.pipeline.shortlisted}
							caption="Waiting for your decision"
							icon={<StarBorderOutlined />}
						/>
						<StatCard
							label="Hired"
							value={dashboard?.pipeline.hired}
							icon={<CheckCircleOutlined />}
						/>
					</Box>
					<Box
						sx={{
							display: "grid",
							gap: 3,
							gridTemplateColumns: {
								xs: "minmax(0, 1fr)",
								md: "minmax(0, 5fr) minmax(0, 7fr)",
							},
							alignItems: "start",
						}}
					>
						<DashboardSection
							title="Pipeline"
							description="Applicants per stage, across all your jobs."
							action={{ label: "View jobs", to: PATHS.recruiterJobs }}
						>
							{dashboard === undefined ? (
								<Stack spacing={2} aria-hidden sx={{ px: 3, pt: 1, pb: 3 }}>
									{Array.from({ length: STAGE_ROWS }, (_, index) => (
										// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
										<Box key={index}>
											<Skeleton width="45%" />
											<Skeleton variant="rounded" height={8} />
										</Box>
									))}
								</Stack>
							) : dashboard.pipeline.total === 0 ? (
								<SectionEmpty>
									No applicants yet. Publish a job and applications appear here.
								</SectionEmpty>
							) : (
								<Box sx={{ px: { xs: 2, sm: 3 }, pt: 1, pb: 3 }}>
									<StageBreakdown counts={dashboard.pipeline} />
								</Box>
							)}
						</DashboardSection>
						<DashboardSection
							title="Top matches to review"
							description="Best AI matches still in New or AI Screened, on your open jobs."
						>
							<DashboardApplicantList
								applicants={dashboard?.topMatches}
								label="Top matches to review"
								emptyMessage="No scored applicants are waiting for review. New applicants appear here once the AI has screened them."
								onViewMatch={setMatchApplicant}
							/>
						</DashboardSection>
					</Box>
					<DashboardSection
						title="Recent applicants"
						description="The latest applications to any of your jobs."
					>
						<DashboardApplicantList
							applicants={dashboard?.recentApplicants}
							label="Recent applicants"
							emptyMessage="No one has applied to your jobs yet."
							onViewMatch={setMatchApplicant}
							showStage
						/>
					</DashboardSection>
				</Stack>
			)}
			<ApplicantMatchDrawer
				applicant={matchApplicant}
				onClose={() => setMatchApplicant(null)}
			/>
		</>
	);
}
