import ArrowBack from "@mui/icons-material/ArrowBack";
import Link from "@mui/material/Link";
import type { ReactNode } from "react";
import { Link as RouterLink } from "react-router";

export function BackLink({
	to,
	children,
}: {
	to: string;
	children: ReactNode;
}) {
	return (
		<Link
			component={RouterLink}
			to={to}
			underline="hover"
			color="textSecondary"
			variant="body2"
			sx={{
				display: "inline-flex",
				alignItems: "center",
				gap: 0.5,
				alignSelf: "flex-start",
			}}
		>
			<ArrowBack sx={{ fontSize: 16 }} />
			{children}
		</Link>
	);
}
