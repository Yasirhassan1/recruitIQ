import Add from "@mui/icons-material/Add";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import WorkOutlineOutlined from "@mui/icons-material/WorkOutlineOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Divider from "@mui/material/Divider";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import TablePagination from "@mui/material/TablePagination";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router";
import { PATHS } from "../../../app/paths";
import { PageHeader } from "../../../components/layout/PageHeader";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import { useDebouncedSearch } from "../../../lib/useDebouncedSearch";
import { JobsTable } from "../components/JobsTable";
import { useJobLifecycle } from "../hooks/useJobLifecycle";
import { PAGE_SIZE_OPTIONS, useJobListParams } from "../hooks/useJobListParams";
import { useRecruiterJobs } from "../hooks/useRecruiterJobs";
import { JOB_SORT_LABELS, JOB_STATUS_LABELS } from "../labels";
import { JOB_SORTS, JOB_STATUSES, type JobStatus } from "../types";

const ALL_STATUSES = "all";

function NewJobButton() {
	return (
		<Button
			component={RouterLink}
			to={PATHS.newJob}
			variant="contained"
			startIcon={<Add />}
		>
			New job
		</Button>
	);
}

function EmptyState({
	isFiltered,
	onClear,
}: {
	isFiltered: boolean;
	onClear: () => void;
}) {
	return (
		<Stack
			spacing={1.5}
			sx={{ alignItems: "center", textAlign: "center", py: 8, px: 2 }}
		>
			<WorkOutlineOutlined sx={{ fontSize: 40, color: "text.disabled" }} />
			<Typography variant="h5" component="h2">
				{isFiltered ? "No jobs match your filters" : "No jobs yet"}
			</Typography>
			<Typography color="textSecondary" sx={{ maxWidth: 420 }}>
				{isFiltered
					? "Try a different search term or status."
					: "Create your first job. It stays a draft until you publish it."}
			</Typography>
			<Box sx={{ pt: 1 }}>
				{isFiltered ? (
					<Button onClick={onClear}>Clear filters</Button>
				) : (
					<NewJobButton />
				)}
			</Box>
		</Stack>
	);
}

export function RecruiterJobsPage() {
	const { params, update } = useJobListParams();
	const jobsQuery = useRecruiterJobs(params);
	const lifecycle = useJobLifecycle();
	const { input: searchInput, setInput: setSearchInput } = useDebouncedSearch(
		params.search ?? "",
		(search) => update({ search }),
	);

	const isFiltered = Boolean(params.status || params.search);
	const clearFilters = () => {
		setSearchInput("");
		update({ status: undefined, search: "" });
	};
	const jobs = jobsQuery.data?.items;
	const isEmpty = jobsQuery.isSuccess && jobsQuery.data.total === 0;

	return (
		<>
			<PageHeader
				title="Jobs"
				description="Create, publish and close your job postings."
				actions={<NewJobButton />}
			/>

			<Card>
				<Tabs
					value={params.status ?? ALL_STATUSES}
					onChange={(_, value: JobStatus | typeof ALL_STATUSES) =>
						update({ status: value === ALL_STATUSES ? undefined : value })
					}
					variant="scrollable"
					allowScrollButtonsMobile
					aria-label="Filter by status"
					sx={{ px: 1 }}
				>
					<Tab label="All" value={ALL_STATUSES} />
					{JOB_STATUSES.map((status) => (
						<Tab
							key={status}
							label={JOB_STATUS_LABELS[status]}
							value={status}
						/>
					))}
				</Tabs>
				<Divider />
				<Stack
					direction={{ xs: "column", sm: "row" }}
					spacing={2}
					sx={{ p: 2 }}
				>
					<TextField
						type="search"
						label="Search by title"
						size="small"
						value={searchInput}
						onChange={(event) => setSearchInput(event.target.value)}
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
							update({ sort: event.target.value as (typeof JOB_SORTS)[number] })
						}
						sx={{ minWidth: { sm: 200 }, width: { sm: "auto" } }}
					>
						{JOB_SORTS.map((sort) => (
							<MenuItem key={sort} value={sort}>
								{JOB_SORT_LABELS[sort]}
							</MenuItem>
						))}
					</TextField>
				</Stack>
				<Divider />

				{jobsQuery.isError ? (
					<Box sx={{ p: 2 }}>
						<Alert
							severity="error"
							action={
								<Button
									color="inherit"
									size="small"
									onClick={() => jobsQuery.refetch()}
								>
									Retry
								</Button>
							}
						>
							{getApiErrorMessage(
								jobsQuery.error,
								"We couldn't load your jobs.",
							)}
						</Alert>
					</Box>
				) : isEmpty ? (
					<EmptyState isFiltered={isFiltered} onClear={clearFilters} />
				) : (
					<>
						<JobsTable
							jobs={jobs}
							isLoading={jobsQuery.isPending}
							isRefreshing={jobsQuery.isPlaceholderData}
							onPublish={lifecycle.publish}
							onClose={lifecycle.requestClose}
							actionsDisabled={lifecycle.isPending}
						/>
						<TablePagination
							component="div"
							count={jobsQuery.data?.total ?? 0}
							page={params.page - 1}
							rowsPerPage={params.pageSize}
							rowsPerPageOptions={[...PAGE_SIZE_OPTIONS]}
							onPageChange={(_, page) => update({ page: page + 1 })}
							onRowsPerPageChange={(event) =>
								update({ pageSize: Number(event.target.value) })
							}
						/>
					</>
				)}
			</Card>
			{lifecycle.confirmDialog}
		</>
	);
}
