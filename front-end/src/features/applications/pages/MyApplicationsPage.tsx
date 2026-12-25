import AssignmentOutlined from "@mui/icons-material/AssignmentOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Divider from "@mui/material/Divider";
import Link from "@mui/material/Link";
import Pagination from "@mui/material/Pagination";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Fragment } from "react";
import { Link as RouterLink, useSearchParams } from "react-router";
import { jobDetailsPath, PATHS } from "../../../app/paths";
import { PageHeader } from "../../../components/layout/PageHeader";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import { formatDate } from "../../../lib/format/formatDate";
import { readPositiveInt, writeParam } from "../../../lib/searchParams";
import {
	EMPLOYMENT_TYPE_LABELS,
	WORKPLACE_TYPE_LABELS,
} from "../../jobs/labels";
import { ApplicationStatusChip } from "../components/ApplicationStatusChip";
import { useMyApplications } from "../hooks/useApplications";
import { CANDIDATE_STAGE_COPY } from "../labels";
import type { Application } from "../types";

const PAGE_SIZE = 10;
const SKELETON_ROWS = 3;

function jobSummary(application: Application): string {
	const { job } = application;
	return [
		EMPLOYMENT_TYPE_LABELS[job.employmentType],
		WORKPLACE_TYPE_LABELS[job.workplaceType],
		job.location,
	]
		.filter(Boolean)
		.join(" · ");
}

function ApplicationRow({ application }: { application: Application }) {
	const { job, status } = application;
	return (
		<Stack
			component="li"
			direction={{ xs: "column", sm: "row" }}
			spacing={{ xs: 1.5, sm: 3 }}
			sx={{ p: { xs: 2, sm: 3 }, justifyContent: "space-between" }}
		>
			<Stack spacing={0.5} sx={{ minWidth: 0 }}>
				<Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600 }}>
					{job.isOpen ? (
						<Link
							component={RouterLink}
							to={jobDetailsPath(job.id)}
							color="inherit"
							underline="hover"
							sx={{ overflowWrap: "anywhere" }}
						>
							{job.title}
						</Link>
					) : (
						// A closed job's page is gone; the title stays for the record.
						<Box component="span" sx={{ overflowWrap: "anywhere" }}>
							{job.title}
						</Box>
					)}
				</Typography>
				<Typography variant="body2" color="textSecondary">
					{jobSummary(application)}
				</Typography>
				<Typography variant="body2" color="textSecondary">
					Applied {formatDate(application.appliedAt)}
					{!job.isOpen && " · This job is closed"}
				</Typography>
			</Stack>
			<Stack
				spacing={0.75}
				sx={{
					alignItems: { sm: "flex-end" },
					flexShrink: 0,
					maxWidth: { sm: 280 },
				}}
			>
				<ApplicationStatusChip status={status} />
				<Typography
					variant="body2"
					color="textSecondary"
					sx={{ textAlign: { sm: "right" } }}
				>
					{CANDIDATE_STAGE_COPY[status].description}
				</Typography>
			</Stack>
		</Stack>
	);
}

function EmptyState() {
	return (
		<Stack
			spacing={1.5}
			sx={{ alignItems: "center", textAlign: "center", py: 8, px: 2 }}
		>
			<AssignmentOutlined sx={{ fontSize: 40, color: "text.disabled" }} />
			<Typography variant="h5" component="h2">
				No applications yet
			</Typography>
			<Typography color="textSecondary" sx={{ maxWidth: 420 }}>
				When you apply to a job, you can follow its progress here.
			</Typography>
			<Box sx={{ pt: 1 }}>
				<Button component={RouterLink} to={PATHS.jobBoard} variant="contained">
					Find jobs
				</Button>
			</Box>
		</Stack>
	);
}

export function MyApplicationsPage() {
	const [searchParams, setSearchParams] = useSearchParams();
	const page = readPositiveInt(searchParams.get("page")) ?? 1;
	const applicationsQuery = useMyApplications({ page, pageSize: PAGE_SIZE });
	const data = applicationsQuery.data;
	const pageCount = data ? Math.ceil(data.total / data.pageSize) : 0;

	const changePage = (nextPage: number) =>
		setSearchParams(
			(current) => {
				const next = new URLSearchParams(current);
				writeParam(next, "page", nextPage, "1");
				return next;
			},
			{ replace: true },
		);

	return (
		<>
			<PageHeader
				title="My applications"
				description="Follow the progress of every job you have applied to."
			/>
			{applicationsQuery.isError ? (
				<Alert
					severity="error"
					action={
						<Button
							color="inherit"
							size="small"
							onClick={() => applicationsQuery.refetch()}
						>
							Retry
						</Button>
					}
				>
					{getApiErrorMessage(
						applicationsQuery.error,
						"We couldn't load your applications.",
					)}
				</Alert>
			) : (
				<Card>
					{data?.total === 0 ? (
						<EmptyState />
					) : (
						<Stack
							component="ul"
							aria-label="Applications"
							aria-busy={
								applicationsQuery.isPending ||
								applicationsQuery.isPlaceholderData
							}
							sx={{
								m: 0,
								p: 0,
								listStyle: "none",
								opacity: applicationsQuery.isPlaceholderData ? 0.6 : 1,
								transition: (theme) => theme.transitions.create("opacity"),
							}}
						>
							{data
								? data.items.map((application, index) => (
										<Fragment key={application.id}>
											{index > 0 && <Divider component="li" aria-hidden />}
											<ApplicationRow application={application} />
										</Fragment>
									))
								: Array.from({ length: SKELETON_ROWS }, (_, index) => (
										// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
										<Box component="li" key={index} sx={{ p: 3 }} aria-hidden>
											<Skeleton width="40%" />
											<Skeleton width="60%" />
										</Box>
									))}
						</Stack>
					)}
				</Card>
			)}
			{pageCount > 1 && (
				<Pagination
					count={pageCount}
					page={Math.min(page, pageCount)}
					onChange={(_, nextPage) => changePage(nextPage)}
					color="primary"
					sx={{ display: "flex", justifyContent: "center", pt: 3 }}
				/>
			)}
		</>
	);
}
