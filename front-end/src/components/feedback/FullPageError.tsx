import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

type FullPageErrorProps = {
	title?: string;
	message: string;
	onRetry?: () => void;
	isRetrying?: boolean;
};

export function FullPageError({
	title = "Something went wrong",
	message,
	onRetry,
	isRetrying = false,
}: FullPageErrorProps) {
	return (
		<Box
			role="alert"
			sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 3 }}
		>
			<Stack spacing={2} sx={{ maxWidth: 420, textAlign: "center" }}>
				<Typography variant="h4" component="h1">
					{title}
				</Typography>
				<Typography color="textSecondary">{message}</Typography>
				{onRetry && (
					<Box>
						<Button variant="contained" onClick={onRetry} loading={isRetrying}>
							Try again
						</Button>
					</Box>
				)}
			</Stack>
		</Box>
	);
}
