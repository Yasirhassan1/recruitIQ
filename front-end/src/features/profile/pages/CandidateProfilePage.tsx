import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import { PageHeader } from "../../../components/layout/PageHeader";
import { SettingsSection } from "../../../components/layout/SettingsSection";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import { CandidateProfileForm } from "../components/CandidateProfileForm";
import { useCandidateProfile } from "../hooks/useCandidateProfile";

const FIELD_COUNT = 5;

export function CandidateProfilePage() {
	const profileQuery = useCandidateProfile();

	return (
		<>
			<PageHeader
				title="Profile"
				description="Tell recruiters who you are and how to reach you."
			/>
			<SettingsSection
				title="Contact and links"
				description="Recruiters see these details next to each application you send. Everything is optional."
			>
				{profileQuery.isError ? (
					<Alert
						severity="error"
						action={
							<Button
								color="inherit"
								size="small"
								onClick={() => profileQuery.refetch()}
							>
								Retry
							</Button>
						}
					>
						{getApiErrorMessage(
							profileQuery.error,
							"We couldn't load your profile.",
						)}
					</Alert>
				) : profileQuery.data ? (
					<CandidateProfileForm profile={profileQuery.data} />
				) : (
					<Stack spacing={2.5} aria-busy="true" aria-label="Loading profile">
						{Array.from({ length: FIELD_COUNT }, (_, index) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
							<Skeleton key={index} variant="rounded" height={56} />
						))}
					</Stack>
				)}
			</SettingsSection>
		</>
	);
}
