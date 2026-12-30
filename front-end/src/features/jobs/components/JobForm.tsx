import { zodResolver } from "@hookform/resolvers/zod";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button, { type ButtonProps } from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { type ReactNode, useEffect, useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { FormTextField } from "../../../components/form/FormTextField";
import {
	getApiErrorMessage,
	getApiFieldErrors,
} from "../../../lib/api/apiError";
import { applyApiFieldErrors } from "../../../lib/forms/applyApiFieldErrors";
import { EDUCATION_LEVEL_LABELS } from "../../screening/labels";
import { EDUCATION_LEVELS } from "../../screening/types";
import { EMPLOYMENT_TYPE_LABELS, WORKPLACE_TYPE_LABELS } from "../labels";
import {
	DESCRIPTION_MAX_LENGTH,
	formValuesToJobInput,
	type JobFormValues,
	jobFormSchema,
} from "../schemas";
import { EMPLOYMENT_TYPES, type JobInput, WORKPLACE_TYPES } from "../types";
import { SkillsField } from "./SkillsField";

const API_FIELD_TO_FORM_FIELD = {
	title: "title",
	description: "description",
	location: "location",
	employment_type: "employmentType",
	workplace_type: "workplaceType",
	required_skills: "requiredSkills",
	min_experience_years: "minExperienceYears",
	required_education: "requiredEducation",
} as const;

export type SubmitAction<TIntent extends string> = {
	intent: TIntent;
	label: string;
	variant?: ButtonProps["variant"];
};

type JobFormProps<TIntent extends string> = {
	defaultValues: JobFormValues;
	/** The first action is the default, used when Enter submits the form. */
	submitActions: readonly [SubmitAction<TIntent>, ...SubmitAction<TIntent>[]];
	onSubmit: (input: JobInput, intent: TIntent) => void;
	/** Set while a submission is in flight; that button shows a spinner. */
	pendingIntent: TIntent | null;
	submitError: unknown;
	/** Extra controls before the submit buttons, e.g. a Cancel link. */
	secondaryActions?: ReactNode;
};

/** Shared by the create and edit pages. Server field errors land on their fields. */
export function JobForm<TIntent extends string>({
	defaultValues,
	submitActions,
	onSubmit,
	pendingIntent,
	submitError,
	secondaryActions,
}: JobFormProps<TIntent>) {
	const { control, handleSubmit, setError, watch } = useForm<JobFormValues>({
		resolver: zodResolver(jobFormSchema),
		defaultValues,
	});
	const intentRef = useRef<TIntent>(submitActions[0].intent);
	const descriptionLength = watch("description").length;

	useEffect(() => {
		if (submitError) {
			applyApiFieldErrors(submitError, setError, API_FIELD_TO_FORM_FIELD);
		}
	}, [submitError, setError]);
	// Errors that belong to a field are shown on it; anything else in an alert.
	const hasFieldErrors = Object.keys(getApiFieldErrors(submitError)).some(
		(field) => field in API_FIELD_TO_FORM_FIELD,
	);
	const showAlert = Boolean(submitError) && !hasFieldErrors;

	return (
		<Box
			component="form"
			noValidate
			onSubmit={handleSubmit((values) =>
				onSubmit(formValuesToJobInput(values), intentRef.current),
			)}
		>
			<Stack spacing={3}>
				{showAlert && (
					<Alert severity="error">{getApiErrorMessage(submitError)}</Alert>
				)}

				<Card>
					<CardContent sx={{ p: { xs: 2, sm: 3 } }}>
						<Typography variant="h5" component="h2" sx={{ mb: 2.5 }}>
							Role
						</Typography>
						<Stack spacing={2.5}>
							<FormTextField control={control} name="title" label="Job title" />
							<Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
								<FormTextField
									control={control}
									name="employmentType"
									label="Employment type"
									select
								>
									{EMPLOYMENT_TYPES.map((type) => (
										<MenuItem key={type} value={type}>
											{EMPLOYMENT_TYPE_LABELS[type]}
										</MenuItem>
									))}
								</FormTextField>
								<FormTextField
									control={control}
									name="workplaceType"
									label="Workplace"
									select
								>
									{WORKPLACE_TYPES.map((type) => (
										<MenuItem key={type} value={type}>
											{WORKPLACE_TYPE_LABELS[type]}
										</MenuItem>
									))}
								</FormTextField>
							</Stack>
							<FormTextField
								control={control}
								name="location"
								label="Location"
								helperText="Optional. City or region, e.g. Skardu, Gilgit-Baltistan."
							/>
						</Stack>
					</CardContent>
				</Card>

				<Card>
					<CardContent sx={{ p: { xs: 2, sm: 3 } }}>
						<Typography variant="h5" component="h2" sx={{ mb: 0.5 }}>
							Requirements
						</Typography>
						<Typography variant="body2" color="textSecondary" sx={{ mb: 2.5 }}>
							Used to match and score candidates against this job.
						</Typography>
						<Stack spacing={2.5}>
							<Controller
								control={control}
								name="requiredSkills"
								render={({ field, fieldState }) => (
									<SkillsField
										value={field.value}
										onChange={field.onChange}
										onBlur={field.onBlur}
										error={fieldState.error?.message}
									/>
								)}
							/>
							<Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
								<FormTextField
									control={control}
									name="minExperienceYears"
									label="Minimum experience (years)"
									slotProps={{ htmlInput: { inputMode: "numeric" } }}
									helperText="Optional."
								/>
								<FormTextField
									control={control}
									name="requiredEducation"
									label="Minimum education"
									select
									helperText="Candidates one level below get partial credit."
								>
									<MenuItem value="">Not required</MenuItem>
									{EDUCATION_LEVELS.map((level) => (
										<MenuItem key={level} value={level}>
											{EDUCATION_LEVEL_LABELS[level]}
										</MenuItem>
									))}
								</FormTextField>
							</Stack>
						</Stack>
					</CardContent>
				</Card>

				<Card>
					<CardContent sx={{ p: { xs: 2, sm: 3 } }}>
						<Typography variant="h5" component="h2" sx={{ mb: 2.5 }}>
							Description
						</Typography>
						<FormTextField
							control={control}
							name="description"
							label="Job description"
							multiline
							minRows={8}
							helperText={`${descriptionLength.toLocaleString()} / ${DESCRIPTION_MAX_LENGTH.toLocaleString()} characters. Responsibilities, team and what success looks like.`}
						/>
					</CardContent>
				</Card>

				<Box
					sx={{
						display: "flex",
						gap: 1.5,
						justifyContent: "flex-end",
						flexWrap: "wrap",
					}}
				>
					{secondaryActions}
					{submitActions.map((action) => (
						<Button
							key={action.intent}
							type="submit"
							variant={action.variant ?? "contained"}
							loading={pendingIntent === action.intent}
							disabled={
								pendingIntent !== null && pendingIntent !== action.intent
							}
							onClick={() => {
								intentRef.current = action.intent;
							}}
						>
							{action.label}
						</Button>
					))}
				</Box>
			</Stack>
		</Box>
	);
}
