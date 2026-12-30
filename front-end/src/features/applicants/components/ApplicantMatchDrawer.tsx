import CloseOutlined from "@mui/icons-material/CloseOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Divider from "@mui/material/Divider";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import { CandidateContact } from "../../profile/components/CandidateContact";
import { ResumeProfileView } from "../../screening/components/ResumeProfileView";
import { ScoreBreakdown } from "../../screening/components/ScoreBreakdown";
import { useApplicantScreening } from "../../screening/hooks/useScreening";
import type { ApplicantScreening } from "../../screening/types";
import type { Applicant } from "../types";

const DRAWER_WIDTH = 440;
const TITLE_ID = "applicant-match-title";

function LoadingState() {
	return (
		<Stack spacing={2} aria-busy="true" aria-label="Loading match">
			<Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
				<Skeleton variant="circular" width={72} height={72} />
				<Box sx={{ flex: 1 }}>
					<Skeleton width="50%" />
					<Skeleton width="90%" />
				</Box>
			</Stack>
			{[0, 1, 2, 3].map((row) => (
				<Box key={row}>
					<Skeleton width="40%" />
					<Skeleton variant="rounded" height={6} sx={{ my: 0.75 }} />
				</Box>
			))}
		</Stack>
	);
}

function StatusMessage({ screening }: { screening: ApplicantScreening }) {
	switch (screening.state) {
		case "in_progress":
			return (
				<Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
					<CircularProgress size={18} />
					<Typography color="textSecondary">
						Screening this resume. The match appears here in a moment.
					</Typography>
				</Stack>
			);
		case "failed":
			return (
				<Alert severity="warning">
					This resume couldn't be screened automatically, for example because
					its layout couldn't be read. Review it by hand.
				</Alert>
			);
		case "unavailable":
			return (
				<Alert severity="info">
					This application was sent without a resume, so there is nothing to
					screen.
				</Alert>
			);
		case "complete":
			return null;
	}
}

function DrawerBody({ applicant }: { applicant: Applicant }) {
	const query = useApplicantScreening(applicant.id);
	if (query.isPending) return <LoadingState />;
	if (query.isError) {
		return (
			<Alert
				severity="error"
				action={
					<Button color="inherit" size="small" onClick={() => query.refetch()}>
						Retry
					</Button>
				}
			>
				{getApiErrorMessage(query.error, "We couldn't load this match.")}
			</Alert>
		);
	}
	const { score, profile, candidateProfile } = query.data;
	return (
		<Stack spacing={3}>
			<CandidateContact
				profile={candidateProfile}
				email={applicant.candidate.email}
			/>
			<Divider />
			<StatusMessage screening={query.data} />
			{score && <ScoreBreakdown score={score} />}
			{profile && (
				<>
					<Divider />
					<Box>
						<Typography variant="h6" component="h3" sx={{ mb: 1.5 }}>
							Extracted from the resume
						</Typography>
						<ResumeProfileView profile={profile} />
					</Box>
				</>
			)}
		</Stack>
	);
}

type ApplicantMatchDrawerProps = {
	/** The applicant to explain; null keeps the drawer closed. */
	applicant: Applicant | null;
	onClose: () => void;
};

/** Who an applicant is and why they scored as they did, beside the list or board. */
export function ApplicantMatchDrawer({
	applicant,
	onClose,
}: ApplicantMatchDrawerProps) {
	return (
		<Drawer
			anchor="right"
			open={applicant !== null}
			onClose={onClose}
			slotProps={{
				paper: {
					"aria-labelledby": TITLE_ID,
					sx: { width: { xs: "100%", sm: DRAWER_WIDTH } },
				},
			}}
		>
			{applicant && (
				<>
					<Stack
						direction="row"
						spacing={1}
						sx={{
							alignItems: "flex-start",
							px: 3,
							py: 2,
							borderBottom: 1,
							borderColor: "divider",
						}}
					>
						<Box sx={{ flex: 1, minWidth: 0 }}>
							<Typography variant="overline" color="textSecondary">
								Applicant
							</Typography>
							<Typography
								id={TITLE_ID}
								variant="h5"
								component="h2"
								sx={{ overflowWrap: "anywhere" }}
							>
								{applicant.candidate.fullName}
							</Typography>
						</Box>
						<IconButton aria-label="Close" onClick={onClose} edge="end">
							<CloseOutlined />
						</IconButton>
					</Stack>
					<Box sx={{ p: 3, overflowY: "auto" }}>
						<DrawerBody applicant={applicant} />
					</Box>
				</>
			)}
		</Drawer>
	);
}
