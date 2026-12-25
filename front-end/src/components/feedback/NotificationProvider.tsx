import Alert from "@mui/material/Alert";
import Snackbar from "@mui/material/Snackbar";
import { type ReactNode, useCallback, useState } from "react";
import {
	NotificationContext,
	type NotificationSeverity,
} from "./NotificationContext";

const AUTO_HIDE_MS = 4_000;

type Notification = {
	id: number;
	message: string;
	severity: NotificationSeverity;
};

export function NotificationProvider({ children }: { children: ReactNode }) {
	const [current, setCurrent] = useState<Notification | null>(null);

	const notify = useCallback(
		(message: string, severity: NotificationSeverity = "success") => {
			setCurrent({ id: Date.now(), message, severity });
		},
		[],
	);

	const close = (_event?: unknown, reason?: string) => {
		// Clicking elsewhere on the page should not dismiss the message.
		if (reason !== "clickaway") setCurrent(null);
	};

	return (
		<NotificationContext.Provider value={notify}>
			{children}
			<Snackbar
				key={current?.id}
				open={current !== null}
				autoHideDuration={AUTO_HIDE_MS}
				onClose={close}
				anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
			>
				{current ? (
					<Alert
						severity={current.severity}
						variant="filled"
						onClose={close}
						sx={{ width: "100%" }}
					>
						{current.message}
					</Alert>
				) : undefined}
			</Snackbar>
		</NotificationContext.Provider>
	);
}
