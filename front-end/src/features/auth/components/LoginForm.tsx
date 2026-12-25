import { zodResolver } from "@hookform/resolvers/zod";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { FormPasswordField } from "../../../components/form/FormPasswordField";
import { FormTextField } from "../../../components/form/FormTextField";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import { useAuth } from "../context/useAuth";
import { type LoginFormValues, loginSchema } from "../schemas";

export function LoginForm() {
	const { login } = useAuth();
	const loginMutation = useMutation({ mutationFn: login });
	const { control, handleSubmit } = useForm<LoginFormValues>({
		resolver: zodResolver(loginSchema),
		defaultValues: { email: "", password: "" },
	});

	// On success, <GuestOnlyRoute> sees the signed-in user and redirects.
	const onSubmit = handleSubmit((values) => loginMutation.mutate(values));

	return (
		<Stack component="form" spacing={2.5} onSubmit={onSubmit} noValidate>
			{loginMutation.isError && (
				<Alert severity="error">
					{getApiErrorMessage(loginMutation.error)}
				</Alert>
			)}
			<FormTextField
				control={control}
				name="email"
				label="Email"
				type="email"
				autoComplete="email"
				autoFocus
			/>
			<FormPasswordField
				control={control}
				name="password"
				label="Password"
				autoComplete="current-password"
			/>
			<Button
				type="submit"
				variant="contained"
				size="large"
				fullWidth
				loading={loginMutation.isPending}
			>
				Sign in
			</Button>
		</Stack>
	);
}
