import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import { useId } from "react";

type ConfirmDialogProps = {
	open: boolean;
	title: string;
	description: string;
	confirmLabel: string;
	onConfirm: () => void;
	onCancel: () => void;
	isConfirming?: boolean;
	destructive?: boolean;
};

export function ConfirmDialog({
	open,
	title,
	description,
	confirmLabel,
	onConfirm,
	onCancel,
	isConfirming = false,
	destructive = false,
}: ConfirmDialogProps) {
	const titleId = useId();
	const descriptionId = useId();

	return (
		<Dialog
			open={open}
			onClose={isConfirming ? undefined : onCancel}
			aria-labelledby={titleId}
			aria-describedby={descriptionId}
			maxWidth="xs"
			fullWidth
		>
			<DialogTitle id={titleId}>{title}</DialogTitle>
			<DialogContent>
				<DialogContentText id={descriptionId}>{description}</DialogContentText>
			</DialogContent>
			<DialogActions sx={{ px: 3, pb: 2 }}>
				<Button onClick={onCancel} disabled={isConfirming} color="inherit">
					Cancel
				</Button>
				<Button
					onClick={onConfirm}
					loading={isConfirming}
					variant="contained"
					color={destructive ? "error" : "primary"}
				>
					{confirmLabel}
				</Button>
			</DialogActions>
		</Dialog>
	);
}
