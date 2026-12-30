import { zodResolver } from "@hookform/resolvers/zod";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { useForm } from "react-hook-form";
import { useNotify } from "../../../components/feedback/NotificationContext";
import { FormTextField } from "../../../components/form/FormTextField";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import { applyApiFieldErrors } from "../../../lib/forms/applyApiFieldErrors";
import { useSaveCandidateProfile } from "../hooks/useCandidateProfile";
import {
	type CandidateProfileFormValues,
	candidateProfileSchema,
	toProfileFormValues,
	toProfileInput,
} from "../schemas";
import type { CandidateProfile } from "../types";

const API_FIELDS = {
	headline: "headline",
	location: "location",
	phone: "phone",
	linkedin_url: "linkedinUrl",
	website_url: "websiteUrl",
} as const;

export function CandidateProfileForm({
	profile,
}: {
	profile: CandidateProfile;
}) {
	const notify = useNotify();
	const saveMutation = useSaveCandidateProfile();
	const {
		control,
		handleSubmit,
		reset,
		setError,
		formState: { isDirty },
	} = useForm<CandidateProfileFormValues>({
		resolver: zodResolver(candidateProfileSchema),
		defaultValues: toProfileFormValues(profile),
	});

	const onSubmit = handleSubmit((values) =>
		saveMutation.mutate(toProfileInput(values), {
			onSuccess: (saved) => {
				// Show what was stored, e.g. "cara.dev" saved as https://cara.dev.
				reset(toProfileFormValues(saved));
				notify("Profile saved");
			},
			onError: (error) => applyApiFieldErrors(error, setError, API_FIELDS),
		}),
	);

	return (
		<Stack component="form" spacing={2.5} onSubmit={onSubmit} noValidate>
			{saveMutation.isError && (
				<Alert severity="error">
					{getApiErrorMessage(
						saveMutation.error,
						"We couldn't save your profile.",
					)}
				</Alert>
			)}
			<FormTextField
				control={control}
				name="headline"
				label="Headline"
				placeholder="e.g. Frontend developer"
				helperText="A short line about what you do."
			/>
			<FormTextField
				control={control}
				name="location"
				label="Location"
				placeholder="e.g. Skardu, Gilgit-Baltistan"
				autoComplete="address-level2"
			/>
			<FormTextField
				control={control}
				name="phone"
				label="Phone"
				type="tel"
				placeholder="e.g. +92 300 1234567"
				autoComplete="tel"
			/>
			<FormTextField
				control={control}
				name="linkedinUrl"
				label="LinkedIn"
				type="url"
				placeholder="linkedin.com/in/your-name"
			/>
			<FormTextField
				control={control}
				name="websiteUrl"
				label="Website or portfolio"
				type="url"
				placeholder="your-site.com"
				autoComplete="url"
			/>
			<Box>
				<Button
					type="submit"
					variant="contained"
					disabled={!isDirty}
					loading={saveMutation.isPending}
				>
					Save profile
				</Button>
			</Box>
		</Stack>
	);
}
