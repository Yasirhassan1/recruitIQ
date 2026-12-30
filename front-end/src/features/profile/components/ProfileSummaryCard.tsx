import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router";
import { PATHS } from "../../../app/paths";
import { DashboardSection } from "../../dashboard/components/DashboardSection";
import { useCandidateProfile } from "../hooks/useCandidateProfile";
import { isProfileEmpty } from "../types";

function SummaryBody() {
	const query = useCandidateProfile();
	if (query.isPending) {
		return (
			<Box aria-hidden>
				<Skeleton width="60%" />
				<Skeleton width="40%" />
			</Box>
		);
	}
	if (query.isError) {
		return (
			<Typography color="textSecondary">
				We couldn't load your profile.{" "}
				<Button size="small" onClick={() => query.refetch()}>
					Retry
				</Button>
			</Typography>
		);
	}
	const profile = query.data;
	if (isProfileEmpty(profile)) {
		return (
			<>
				<Typography color="textSecondary" sx={{ mb: 2 }}>
					Add a headline and contact details so recruiters know how to reach
					you.
				</Typography>
				<Button
					component={RouterLink}
					to={PATHS.candidateProfile}
					variant="outlined"
				>
					Complete your profile
				</Button>
			</>
		);
	}
	return (
		<>
			<Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
				{profile.headline ?? "No headline yet"}
			</Typography>
			{profile.location && (
				<Typography variant="body2" color="textSecondary">
					{profile.location}
				</Typography>
			)}
		</>
	);
}

/** The candidate's profile at a glance, with a way to fill it in. */
export function ProfileSummaryCard() {
	const query = useCandidateProfile();
	const filled = query.data !== undefined && !isProfileEmpty(query.data);
	return (
		<DashboardSection
			title="Your profile"
			action={
				filled ? { label: "Edit", to: PATHS.candidateProfile } : undefined
			}
		>
			<Box sx={{ px: { xs: 2, sm: 3 }, pt: 1, pb: 3 }}>
				<SummaryBody />
			</Box>
		</DashboardSection>
	);
}
