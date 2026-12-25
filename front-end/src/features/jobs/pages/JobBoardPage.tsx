import SearchOutlined from "@mui/icons-material/SearchOutlined";
import TravelExploreOutlined from "@mui/icons-material/TravelExploreOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import InputAdornment from "@mui/material/InputAdornment";
import MenuItem from "@mui/material/MenuItem";
import Pagination from "@mui/material/Pagination";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useRef } from "react";
import { PageHeader } from "../../../components/layout/PageHeader";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import { useDebouncedSearch } from "../../../lib/useDebouncedSearch";
import { JobCard, JobCardSkeleton } from "../components/JobCard";
import { useJobBoardSearch } from "../hooks/useJobBoard";
import { useJobBoardParams } from "../hooks/useJobBoardParams";
import {
	BOARD_SORT_LABELS,
	EMPLOYMENT_TYPE_LABELS,
	WORKPLACE_TYPE_LABELS,
} from "../labels";
import {
	BOARD_SORTS,
	type BoardSort,
	EMPLOYMENT_TYPES,
	type EmploymentType,
	WORKPLACE_TYPES,
	type WorkplaceType,
} from "../types";

const SKELETON_CARDS = 3;
// A select's "Any" option; it maps to "no filter".
const ANY = "";

function BoardEmptyState({
	isFiltered,
	onClear,
}: {
	isFiltered: boolean;
	onClear: () => void;
}) {
	return (
		<Card>
			<Stack
				spacing={1.5}
				sx={{ alignItems: "center", textAlign: "center", py: 8, px: 2 }}
			>
				<TravelExploreOutlined sx={{ fontSize: 40, color: "text.disabled" }} />
				<Typography variant="h5" component="h2">
					{isFiltered ? "No jobs match your search" : "No open jobs right now"}
				</Typography>
				<Typography color="textSecondary" sx={{ maxWidth: 420 }}>
					{isFiltered
						? "Try other keywords or remove a filter."
						: "New roles are posted regularly. Check back soon."}
				</Typography>
				{isFiltered && (
					<Box sx={{ pt: 1 }}>
						<Button onClick={onClear}>Clear filters</Button>
					</Box>
				)}
			</Stack>
		</Card>
	);
}

export function JobBoardPage() {
	const { params, update } = useJobBoardParams();
	const jobsQuery = useJobBoardSearch(params);
	const { input: searchInput, setInput: setSearchInput } = useDebouncedSearch(
		params.search ?? "",
		(search) => update({ search }),
	);
	const resultsRef = useRef<HTMLDivElement>(null);

	const isFiltered = Boolean(
		params.search || params.employmentType || params.workplaceType,
	);
	const clearFilters = () => {
		setSearchInput("");
		update({ search: "", employmentType: undefined, workplaceType: undefined });
	};
	const changePage = (page: number) => {
		update({ page });
		resultsRef.current?.scrollIntoView?.({
			behavior: "smooth",
			block: "start",
		});
	};

	const data = jobsQuery.data;
	const pageCount = data ? Math.ceil(data.total / data.pageSize) : 0;

	return (
		<>
			<PageHeader
				title="Find jobs"
				description="Browse open roles and find the ones that fit your skills."
			/>

			<Card sx={{ p: 2, mb: 3 }}>
				<Stack spacing={2}>
					<TextField
						type="search"
						label="Search jobs"
						placeholder="Job title, skill or keyword"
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
					<Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
						<TextField
							select
							size="small"
							label="Employment type"
							value={params.employmentType ?? ANY}
							onChange={(event) =>
								update({
									employmentType:
										(event.target.value as EmploymentType | typeof ANY) ||
										undefined,
								})
							}
							sx={{ flex: 1 }}
						>
							<MenuItem value={ANY}>Any</MenuItem>
							{EMPLOYMENT_TYPES.map((type) => (
								<MenuItem key={type} value={type}>
									{EMPLOYMENT_TYPE_LABELS[type]}
								</MenuItem>
							))}
						</TextField>
						<TextField
							select
							size="small"
							label="Workplace"
							value={params.workplaceType ?? ANY}
							onChange={(event) =>
								update({
									workplaceType:
										(event.target.value as WorkplaceType | typeof ANY) ||
										undefined,
								})
							}
							sx={{ flex: 1 }}
						>
							<MenuItem value={ANY}>Any</MenuItem>
							{WORKPLACE_TYPES.map((type) => (
								<MenuItem key={type} value={type}>
									{WORKPLACE_TYPE_LABELS[type]}
								</MenuItem>
							))}
						</TextField>
						<TextField
							select
							size="small"
							label="Sort"
							value={params.sort}
							onChange={(event) =>
								update({ sort: event.target.value as BoardSort })
							}
							sx={{ flex: 1 }}
						>
							{BOARD_SORTS.map((sort) => (
								<MenuItem key={sort} value={sort}>
									{BOARD_SORT_LABELS[sort]}
								</MenuItem>
							))}
						</TextField>
					</Stack>
				</Stack>
			</Card>

			<Box ref={resultsRef} sx={{ scrollMarginTop: 80 }}>
				{jobsQuery.isError ? (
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
						{getApiErrorMessage(jobsQuery.error, "We couldn't load jobs.")}
					</Alert>
				) : data?.total === 0 ? (
					<BoardEmptyState isFiltered={isFiltered} onClear={clearFilters} />
				) : (
					<Stack spacing={2}>
						<Typography role="status" variant="body2" color="textSecondary">
							{data &&
								`${data.total.toLocaleString()} ${data.total === 1 ? "job" : "jobs"}`}
						</Typography>
						<Stack
							spacing={2}
							aria-label="Job results"
							aria-busy={jobsQuery.isPending || jobsQuery.isPlaceholderData}
							sx={{
								opacity: jobsQuery.isPlaceholderData ? 0.6 : 1,
								transition: (theme) => theme.transitions.create("opacity"),
							}}
						>
							{data
								? data.items.map((job) => <JobCard key={job.id} job={job} />)
								: Array.from({ length: SKELETON_CARDS }, (_, index) => (
										// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
										<JobCardSkeleton key={index} />
									))}
						</Stack>
						{pageCount > 1 && (
							<Pagination
								count={pageCount}
								page={Math.min(params.page, pageCount)}
								onChange={(_, page) => changePage(page)}
								color="primary"
								sx={{ alignSelf: "center", pt: 1 }}
							/>
						)}
					</Stack>
				)}
			</Box>
		</>
	);
}
