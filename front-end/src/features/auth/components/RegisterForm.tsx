import { zodResolver } from "@hookform/resolvers/zod";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { useMutation } from "@tanstack/react-query";
import { Controller, type UseFormSetError, useForm } from "react-hook-form";
import { FormPasswordField } from "../../../components/form/FormPasswordField";
import { FormTextField } from "../../../components/form/FormTextField";
import {
	getApiErrorMessage,
	getApiErrorStatus,
	getApiFieldErrors,
} from "../../../lib/api/apiError";
import { applyApiFieldErrors } from "../../../lib/forms/applyApiFieldErrors";
import { useAuth } from "../context/useAuth";
import {
	PASSWORD_MIN_LENGTH,
	type RegisterFormValues,
	registerSchema,
} from "../schemas";
import type { UserRole } from "../types";
import { RoleSelector } from "./RoleSelector";

const HTTP_CONFLICT = 409;

/** API field names (snake_case) to form field names. */
const API_FIELD_TO_FORM_FIELD = {
	email: "email",
	password: "password",
	full_name: "fullName",
	role: "role",
} as const;

/** Puts server-side errors on the fields they belong to. */
function applyServerFieldErrors(
	error: unknown,
	setError: UseFormSetError<RegisterFormValues>,
): void {
	// A duplicate account is reported on the email field.
	if (getApiErrorStatus(error) === HTTP_CONFLICT) {
		setError("email", { message: getApiErrorMessage(error) });
		return;
	}
	applyApiFieldErrors(error, setError, API_FIELD_TO_FORM_FIELD);
}

type RegisterFormProps = {
	/** The account type selected when the form opens. */
	defaultRole?: UserRole;
};

export function RegisterForm({ defaultRole = "candidate" }: RegisterFormProps) {
	const { register } = useAuth();
	const { control, handleSubmit, setError } = useForm<RegisterFormValues>({
		resolver: zodResolver(registerSchema),
		defaultValues: {
			fullName: "",
			email: "",
			role: defaultRole,
			password: "",
			confirmPassword: "",
		},
	});
	const registerMutation = useMutation({ mutationFn: register });

	const onSubmit = handleSubmit(({ confirmPassword: _, ...payload }) =>
		registerMutation.mutate(payload, {
			onError: (error) => applyServerFieldErrors(error, setError),
		}),
	);

	const showFormError =
		registerMutation.isError &&
		getApiErrorStatus(registerMutation.error) !== HTTP_CONFLICT &&
		Object.keys(getApiFieldErrors(registerMutation.error)).length === 0;

	return (
		<Stack component="form" spacing={2.5} onSubmit={onSubmit} noValidate>
			{showFormError && (
				<Alert severity="error">
					{getApiErrorMessage(registerMutation.error)}
				</Alert>
			)}
			<Controller
				control={control}
				name="role"
				render={({ field, fieldState }) => (
					<RoleSelector
						value={field.value}
						onChange={field.onChange}
						error={fieldState.error?.message}
					/>
				)}
			/>
			<FormTextField
				control={control}
				name="fullName"
				label="Full name"
				autoComplete="name"
				autoFocus
			/>
			<FormTextField
				control={control}
				name="email"
				label="Work or personal email"
				type="email"
				autoComplete="email"
			/>
			<FormPasswordField
				control={control}
				name="password"
				label="Password"
				autoComplete="new-password"
				helperText={`At least ${PASSWORD_MIN_LENGTH} characters, with a letter and a number.`}
			/>
			<FormPasswordField
				control={control}
				name="confirmPassword"
				label="Confirm password"
				autoComplete="new-password"
			/>
			<Button
				type="submit"
				variant="contained"
				size="large"
				fullWidth
				loading={registerMutation.isPending}
			>
				Create account
			</Button>
		</Stack>
	);
}
