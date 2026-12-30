import AssignmentOutlined from "@mui/icons-material/AssignmentOutlined";
import CheckCircleOutlined from "@mui/icons-material/CheckCircleOutlined";
import HourglassEmptyOutlined from "@mui/icons-material/HourglassEmptyOutlined";
import StarBorderOutlined from "@mui/icons-material/StarBorderOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import { Fragment } from "react";
import { Link as RouterLink } from "react-router";
import { PATHS } from "../../../app/paths";
import { PageHeader } from "../../../components/layout/PageHeader";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import type { StageCounts } from "../../applicants/types";
import { ApplicationRow } from "../../applications/components/ApplicationRow";
import { useCurrentUser } from "../../auth/context/useAuth";
import { ProfileSummaryCard } from "../../profile/components/ProfileSummaryCard";
import { DashboardSection, SectionEmpty } from "../components/DashboardSection";
import { NewestJobs } from "../components/NewestJobs";
import { ResumeSummaryCard } from "../components/ResumeSummaryCard";
import { StatCard } from "../components/StatCard";
import { getFirstName } from "../getFirstName";
import { useCandidateDashboard } from "../hooks/useDashboard";
import type { CandidateDashboard } from "../types";

const SKELETON_ROWS = 3;

/** Applications the recruiter has not decided on yet, as candidates see them. */
function inReview(counts: StageCounts | undefined): number | undefined {
	return counts && counts.new + counts.ai_screened;
}

function RecentApplications({
	applications,
}: {
	applications: CandidateDashboard["recentApplications"] | undefined;
}) {
	if (applications?.length === 0) {
		return (
			<SectionEmpty>
				You haven't applied to any jobs yet. Find one that fits and apply with
				your resume.
			</SectionEmpty>
		);
	}
	return (
		<Box
			component="ul"
			aria-label="Recent applications"
			aria-busy={applications === undefined}
			sx={{ m: 0, p: 0, listStyle: "none" }}
		>
			{applications
				? applications.map((application, index) => (
						<Fragment key={application.id}>
							{index > 0 && <Divider component="li" aria-hidden />}
							<ApplicationRow application={application} titleComponent="h3" />
						</Fragment>
					))
				: Array.from({ length: SKELETON_ROWS }, (_, index) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
						<Box component="li" key={index} aria-hidden sx={{ p: 3 }}>
							<Skeleton width="40%" />
							<Skeleton width="60%" />
						</Box>
					))}
		</Box>
	);
}

export function CandidateDashboardPage() {
	const user = useCurrentUser();
	const dashboardQuery = useCandidateDashboard();
	const dashboard = dashboardQuery.data;
	const counts = dashboard?.applications;

	return (
		<>
			<PageHeader
				title={`Welcome back, ${getFirstName(user.fullName)}`}
				description="Your profile and the progress of your applications."
				actions={
					<Button
						component={RouterLink}
						to={PATHS.jobBoard}
						variant="contained"
					>
						Find jobs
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
							label="Applications"
							value={counts?.total}
							icon={<AssignmentOutlined />}
						/>
						<StatCard
							label="In review"
							value={inReview(counts)}
							caption="Waiting on the recruiter"
							icon={<HourglassEmptyOutlined />}
						/>
						<StatCard
							label="Shortlisted"
							value={counts?.shortlisted}
							icon={<StarBorderOutlined />}
						/>
						<StatCard
							label="Hired"
							value={counts?.hired}
							icon={<CheckCircleOutlined />}
						/>
					</Box>
					<Box
						sx={{
							display: "grid",
							gap: 3,
							gridTemplateColumns: {
								xs: "minmax(0, 1fr)",
								md: "minmax(0, 7fr) minmax(0, 5fr)",
							},
							alignItems: "start",
						}}
					>
						<DashboardSection
							title="Recent applications"
							action={{ label: "View all", to: PATHS.myApplications }}
						>
							<RecentApplications
								applications={dashboard?.recentApplications}
							/>
						</DashboardSection>
						<Stack spacing={3} sx={{ minWidth: 0 }}>
							<ProfileSummaryCard />
							<ResumeSummaryCard resumes={dashboard?.resumes} />
							<NewestJobs />
						</Stack>
					</Box>
				</Stack>
			)}
		</>
	);
}
