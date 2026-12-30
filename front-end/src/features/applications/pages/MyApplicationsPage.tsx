import AssignmentOutlined from "@mui/icons-material/AssignmentOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Divider from "@mui/material/Divider";
import Pagination from "@mui/material/Pagination";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Fragment } from "react";
import { Link as RouterLink, useSearchParams } from "react-router";
import { PATHS } from "../../../app/paths";
import { PageHeader } from "../../../components/layout/PageHeader";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import { readPositiveInt, writeParam } from "../../../lib/searchParams";
import { ApplicationRow } from "../components/ApplicationRow";
import { useMyApplications } from "../hooks/useApplications";

const PAGE_SIZE = 10;
const SKELETON_ROWS = 3;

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
