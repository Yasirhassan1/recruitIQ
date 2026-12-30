import GroupOutlined from "@mui/icons-material/GroupOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import ViewKanbanOutlined from "@mui/icons-material/ViewKanbanOutlined";
import ViewListOutlined from "@mui/icons-material/ViewListOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Divider from "@mui/material/Divider";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import TablePagination from "@mui/material/TablePagination";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { Link as RouterLink, useParams } from "react-router";
import { jobEditPath } from "../../../app/paths";
import { PageHeader } from "../../../components/layout/PageHeader";
import {
	getApiErrorMessage,
	getApiErrorStatus,
} from "../../../lib/api/apiError";
import { useDebouncedSearch } from "../../../lib/useDebouncedSearch";
import {
	APPLICATION_STATUSES,
	type ApplicationStatus,
} from "../../applications/types";
import { BackToJobsLink } from "../../jobs/components/BackToJobsLink";
import { JobNotFound } from "../../jobs/components/JobNotFound";
import { JobStatusChip } from "../../jobs/components/JobStatusChip";
import { useRecruiterJob } from "../../jobs/hooks/useRecruiterJobs";
import type { Job } from "../../jobs/types";
import { useFileDownload } from "../../resumes/hooks/useFileDownload";
import { applicantsApi } from "../api/applicantsApi";
import { ApplicantBoard } from "../board/ApplicantBoard";
import { ApplicantMatchDrawer } from "../components/ApplicantMatchDrawer";
import { ApplicantsTable } from "../components/ApplicantsTable";
import {
	APPLICANT_PAGE_SIZE_OPTIONS,
	useApplicantListParams,
} from "../hooks/useApplicantListParams";
import { useApplicants, useStageCounts } from "../hooks/useApplicants";
import { useScreeningRefresh } from "../hooks/useScreeningRefresh";
import { useStageChange } from "../hooks/useStageChange";
import { APPLICANT_SORT_LABELS, RECRUITER_STAGE_LABELS } from "../labels";
import {
	APPLICANT_SORTS,
	type Applicant,
	type ApplicantActions,
	type ApplicantSort,
	type ApplicantView,
	type StageCounts,
} from "../types";

const ALL_STAGES = "all";
const HTTP_NOT_FOUND = 404;

function TabLabel({ label, count }: { label: string; count?: number }) {
	return (
		<span>
			{label}
			{count !== undefined && (
				<>
					{" "}
					<Box
						component="span"
						sx={{
							ml: 0.75,
							px: 0.75,
							borderRadius: 1,
							bgcolor: "action.selected",
							fontSize: "0.75rem",
							fontVariantNumeric: "tabular-nums",
						}}
					>
						{count}
					</Box>
				</>
			)}
		</span>
	);
}

function RetryAlert({
	message,
	onRetry,
}: {
	message: string;
	onRetry: () => void;
}) {
	return (
		<Alert
			severity="error"
			action={
				<Button color="inherit" size="small" onClick={onRetry}>
					Retry
				</Button>
			}
		>
			{message}
		</Alert>
	);
}

type EmptyStateProps = {
	job: Job;
	isFiltered: boolean;
	onClear: () => void;
};

function EmptyState({ job, isFiltered, onClear }: EmptyStateProps) {
	const [title, description] = isFiltered
		? ["No applicants match", "Try a different search term or stage."]
		: [
				"No applicants yet",
				job.status === "draft"
					? "Publish this job so candidates can find it and apply."
					: "Candidates who apply to this job will appear here.",
			];
	return (
		<Stack
			spacing={1.5}
			sx={{ alignItems: "center", textAlign: "center", py: 8, px: 2 }}
		>
			<GroupOutlined sx={{ fontSize: 40, color: "text.disabled" }} />
			<Typography variant="h5" component="h2">
				{title}
			</Typography>
			<Typography color="textSecondary" sx={{ maxWidth: 420 }}>
				{description}
			</Typography>
			{isFiltered && (
				<Box sx={{ pt: 1 }}>
					<Button onClick={onClear}>Clear filters</Button>
				</Box>
			)}
		</Stack>
	);
}

function ViewToggle({
	view,
	onChange,
}: {
	view: ApplicantView;
	onChange: (view: ApplicantView) => void;
}) {
	return (
		<ToggleButtonGroup
			exclusive
			size="small"
			value={view}
			aria-label="View"
			onChange={(_, next: ApplicantView | null) => {
				if (next) onChange(next);
			}}
			sx={{ ml: { sm: "auto" }, alignSelf: { xs: "flex-start", sm: "center" } }}
		>
			<ToggleButton value="list" sx={{ gap: 0.75, px: 1.5 }}>
				<ViewListOutlined fontSize="small" />
				List
			</ToggleButton>
			<ToggleButton value="board" sx={{ gap: 0.75, px: 1.5 }}>
				<ViewKanbanOutlined fontSize="small" />
				Board
			</ToggleButton>
		</ToggleButtonGroup>
	);
}

function HeaderSkeleton() {
	return (
		<Stack spacing={1} sx={{ mb: 4 }} aria-busy="true" aria-label="Loading job">
			<Skeleton width={80} />
			<Skeleton variant="text" width="40%" height={56} />
		</Stack>
	);
}

function stageCount(
	counts: StageCounts | undefined,
	stage: ApplicationStatus | typeof ALL_STAGES,
): number | undefined {
	if (!counts) return undefined;
	return stage === ALL_STAGES ? counts.total : counts[stage];
}

export function ApplicantsPage() {
	const { jobId = "" } = useParams();
	const { params, view, update } = useApplicantListParams();
	const isBoard = view === "board";
	// The job and its applicants load in parallel.
	const jobQuery = useRecruiterJob(jobId);
	// The board loads its own columns; the list query is only needed for the list.
	const applicantsQuery = useApplicants(jobId, params, { enabled: !isBoard });
	const countsQuery = useStageCounts(jobId, params.search);
	const stageChange = useStageChange(jobId);
	const resumeDownload = useFileDownload();
	const [matchApplicant, setMatchApplicant] = useState<Applicant | null>(null);
	useScreeningRefresh(jobId);
	const { input: searchInput, setInput: setSearchInput } = useDebouncedSearch(
		params.search,
		(search) => update({ search }),
	);

	if (jobQuery.isError) {
		if (getApiErrorStatus(jobQuery.error) === HTTP_NOT_FOUND) {
			return <JobNotFound />;
		}
		return (
			<Stack spacing={2}>
				<BackToJobsLink />
				<RetryAlert
					message={getApiErrorMessage(
						jobQuery.error,
						"We couldn't load this job.",
					)}
					onRetry={() => jobQuery.refetch()}
				/>
			</Stack>
		);
	}

	const job = jobQuery.data;
	const isFiltered = Boolean((!isBoard && params.status) || params.search);
	const clearFilters = () => {
		setSearchInput("");
		update({ status: undefined, search: "" });
	};
	const isEmpty = isBoard
		? countsQuery.isSuccess && countsQuery.data.total === 0
		: applicantsQuery.isSuccess && applicantsQuery.data.total === 0;
	const applicantActions: ApplicantActions = {
		onMove: stageChange.move,
		pendingApplicantId: stageChange.pendingApplicantId,
		downloadingApplicantId: resumeDownload.pendingKey,
		onDownloadResume: (applicant) =>
			applicant.resume &&
			resumeDownload.download({
				key: applicant.id,
				fetchUrl: () => applicantsApi.getResumeDownloadUrl(applicant.id),
			}),
		onViewMatch: setMatchApplicant,
	};

	return (
		<>
			{job ? (
				<PageHeader
					eyebrow={<BackToJobsLink />}
					title={job.title}
					description="Review applicants and move them through your hiring pipeline."
					actions={
						<>
							<JobStatusChip status={job.status} />
							<Button
								component={RouterLink}
								to={jobEditPath(job.id)}
								variant="outlined"
							>
								Edit job
							</Button>
						</>
					}
				/>
			) : (
				<HeaderSkeleton />
			)}

			<Card>
				{!isBoard && (
					<>
						<Tabs
							value={params.status ?? ALL_STAGES}
							onChange={(_, value: ApplicationStatus | typeof ALL_STAGES) =>
								update({ status: value === ALL_STAGES ? undefined : value })
							}
							variant="scrollable"
							allowScrollButtonsMobile
							aria-label="Filter by stage"
							sx={{ px: 1 }}
						>
							<Tab
								value={ALL_STAGES}
								label={
									<TabLabel
										label="All"
										count={stageCount(countsQuery.data, ALL_STAGES)}
									/>
								}
							/>
							{APPLICATION_STATUSES.map((stage) => (
								<Tab
									key={stage}
									value={stage}
									label={
										<TabLabel
											label={RECRUITER_STAGE_LABELS[stage].label}
											count={stageCount(countsQuery.data, stage)}
										/>
									}
								/>
							))}
						</Tabs>
						<Divider />
					</>
				)}
				<Stack
					direction={{ xs: "column", sm: "row" }}
					spacing={2}
					sx={{ p: 2 }}
				>
					<TextField
						type="search"
						label="Search by name or email"
						size="small"
						value={searchInput}
						onChange={(event) => setSearchInput(event.target.value)}
						sx={{ minWidth: { sm: 280 } }}
						slotProps={{
							input: {
								startAdornment: (
									<InputAdornment position="start">
										<SearchOutlined fontSize="small" />
									</InputAdornment>
								),
							},
						}}
					/>
					<TextField
						select
						label="Sort"
						size="small"
						value={params.sort}
						onChange={(event) =>
							update({ sort: event.target.value as ApplicantSort })
						}
						sx={{ minWidth: { sm: 200 }, width: { sm: "auto" } }}
					>
						{APPLICANT_SORTS.map((sort) => (
							<MenuItem key={sort} value={sort}>
								{APPLICANT_SORT_LABELS[sort]}
							</MenuItem>
						))}
					</TextField>
					<ViewToggle view={view} onChange={(next) => update({ view: next })} />
				</Stack>
				<Divider />

				{isBoard ? (
					isEmpty && job ? (
						<EmptyState
							job={job}
							isFiltered={isFiltered}
							onClear={clearFilters}
						/>
					) : (
						<ApplicantBoard
							jobId={jobId}
							search={params.search}
							sort={params.sort}
							counts={countsQuery.data}
							actions={applicantActions}
						/>
					)
				) : applicantsQuery.isError ? (
					<Box sx={{ p: 2 }}>
						<RetryAlert
							message={getApiErrorMessage(
								applicantsQuery.error,
								"We couldn't load the applicants.",
							)}
							onRetry={() => applicantsQuery.refetch()}
						/>
					</Box>
				) : isEmpty && job ? (
					<EmptyState
						job={job}
						isFiltered={isFiltered}
						onClear={clearFilters}
					/>
				) : (
					<>
						<ApplicantsTable
							applicants={applicantsQuery.data?.items}
							isLoading={applicantsQuery.isPending || !job}
							isRefreshing={applicantsQuery.isPlaceholderData}
							{...applicantActions}
						/>
						<TablePagination
							component="div"
							count={applicantsQuery.data?.total ?? 0}
							page={params.page - 1}
							rowsPerPage={params.pageSize}
							rowsPerPageOptions={[...APPLICANT_PAGE_SIZE_OPTIONS]}
							onPageChange={(_, page) => update({ page: page + 1 })}
							onRowsPerPageChange={(event) =>
								update({ pageSize: Number(event.target.value) })
							}
						/>
					</>
				)}
			</Card>
			{stageChange.confirmDialog}
			<ApplicantMatchDrawer
				applicant={matchApplicant}
				onClose={() => setMatchApplicant(null)}
			/>
		</>
	);
}
