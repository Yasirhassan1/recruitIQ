import { zodResolver } from "@hookform/resolvers/zod";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { useForm } from "react-hook-form";
import { useNotify } from "../../../components/feedback/NotificationContext";
import { FormTextField } from "../../../components/form/FormTextField";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import { applyApiFieldErrors } from "../../../lib/forms/applyApiFieldErrors";
import { useCurrentUser } from "../../auth/context/useAuth";
import { useUpdateName } from "../hooks/useAccount";
import {
	type AccountDetailsFormValues,
	accountDetailsSchema,
} from "../schemas";

export function AccountDetailsForm() {
	const user = useCurrentUser();
	const notify = useNotify();
	const updateMutation = useUpdateName();
	const {
		control,
		handleSubmit,
		reset,
		setError,
		formState: { isDirty },
	} = useForm<AccountDetailsFormValues>({
		resolver: zodResolver(accountDetailsSchema),
		defaultValues: { fullName: user.fullName },
	});

	const onSubmit = handleSubmit(({ fullName }) =>
		updateMutation.mutate(fullName, {
			onSuccess: (updated) => {
				reset({ fullName: updated.fullName });
				notify("Name saved");
			},
			onError: (error) =>
				applyApiFieldErrors(error, setError, { full_name: "fullName" }),
		}),
	);

	return (
		<Stack component="form" spacing={2.5} onSubmit={onSubmit} noValidate>
			{updateMutation.isError && (
				<Alert severity="error">
					{getApiErrorMessage(
						updateMutation.error,
						"We couldn't save your name.",
					)}
				</Alert>
			)}
			<FormTextField
				control={control}
				name="fullName"
				label="Full name"
				autoComplete="name"
			/>
			<TextField
				label="Email"
				value={user.email}
				helperText="You sign in with this address. It can't be changed yet."
				slotProps={{ input: { readOnly: true } }}
			/>
			<Box>
				<Button
					type="submit"
					variant="contained"
					disabled={!isDirty}
					loading={updateMutation.isPending}
				>
					Save name
				</Button>
			</Box>
		</Stack>
	);
}
