import { zodResolver } from "@hookform/resolvers/zod";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { useForm } from "react-hook-form";
import { useNotify } from "../../../components/feedback/NotificationContext";
import { FormPasswordField } from "../../../components/form/FormPasswordField";
import { getApiErrorCode, getApiErrorMessage } from "../../../lib/api/apiError";
import { applyApiFieldErrors } from "../../../lib/forms/applyApiFieldErrors";
import { useCurrentUser } from "../../auth/context/useAuth";
import { useChangePassword } from "../hooks/useAccount";
import {
	type ChangePasswordFormValues,
	changePasswordSchema,
} from "../schemas";

const EMPTY: ChangePasswordFormValues = {
	currentPassword: "",
	newPassword: "",
	confirmPassword: "",
};

export function ChangePasswordForm() {
	const user = useCurrentUser();
	const notify = useNotify();
	const changeMutation = useChangePassword();
	const { control, handleSubmit, reset, setError } =
		useForm<ChangePasswordFormValues>({
			resolver: zodResolver(changePasswordSchema),
			defaultValues: EMPTY,
		});

	const onSubmit = handleSubmit(({ currentPassword, newPassword }) =>
		changeMutation.mutate(
			{ currentPassword, newPassword },
			{
				onSuccess: () => {
					reset(EMPTY);
					notify("Password changed. You've been signed out on other devices.");
				},
				onError: (error) => {
					if (getApiErrorCode(error) === "incorrect_password") {
						setError(
							"currentPassword",
							{ message: getApiErrorMessage(error) },
							{ shouldFocus: true },
						);
						return;
					}
					applyApiFieldErrors(error, setError, {
						current_password: "currentPassword",
						new_password: "newPassword",
					});
				},
			},
		),
	);

	const showAlert =
		changeMutation.isError &&
		getApiErrorCode(changeMutation.error) !== "incorrect_password";

	return (
		<Stack component="form" spacing={2.5} onSubmit={onSubmit} noValidate>
			{showAlert && (
				<Alert severity="error">
					{getApiErrorMessage(
						changeMutation.error,
						"We couldn't change your password.",
					)}
				</Alert>
			)}
			{/* Lets password managers file the new password under this account. */}
			<input
				type="text"
				name="username"
				autoComplete="username"
				value={user.email}
				readOnly
				hidden
			/>
			<FormPasswordField
				control={control}
				name="currentPassword"
				label="Current password"
				autoComplete="current-password"
			/>
			<FormPasswordField
				control={control}
				name="newPassword"
				label="New password"
				autoComplete="new-password"
				helperText="At least 8 characters, with a letter and a number."
			/>
			<FormPasswordField
				control={control}
				name="confirmPassword"
				label="Confirm new password"
				autoComplete="new-password"
			/>
			<Box>
				<Button
					type="submit"
					variant="contained"
					loading={changeMutation.isPending}
				>
					Change password
				</Button>
			</Box>
		</Stack>
	);
}
