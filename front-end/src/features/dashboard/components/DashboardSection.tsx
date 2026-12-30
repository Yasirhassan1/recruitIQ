import Card from "@mui/material/Card";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { type ReactNode, useId } from "react";
import { Link as RouterLink } from "react-router";

type DashboardSectionProps = {
	title: string;
	description?: string;
	/** A link to the full page behind this summary. */
	action?: { label: string; to: string };
	children: ReactNode;
};

/** A titled card on a dashboard. */
export function DashboardSection({
	title,
	description,
	action,
	children,
}: DashboardSectionProps) {
	const titleId = useId();
	return (
		<Card
			component="section"
			aria-labelledby={titleId}
			sx={{ display: "flex", flexDirection: "column", minWidth: 0 }}
		>
			<Stack
				direction="row"
				spacing={2}
				sx={{
					px: { xs: 2, sm: 3 },
					pt: { xs: 2, sm: 2.5 },
					pb: 1,
					justifyContent: "space-between",
					alignItems: "baseline",
				}}
			>
				<Stack spacing={0.25} sx={{ minWidth: 0 }}>
					<Typography id={titleId} variant="h5" component="h2">
						{title}
					</Typography>
					{description && (
						<Typography variant="body2" color="textSecondary">
							{description}
						</Typography>
					)}
				</Stack>
				{action && (
					<Link
						component={RouterLink}
						to={action.to}
						variant="body2"
						underline="hover"
						sx={{ fontWeight: 600, whiteSpace: "nowrap" }}
					>
						{action.label}
					</Link>
				)}
			</Stack>
			{children}
		</Card>
	);
}

/** The message a dashboard section shows when it has nothing to list. */
export function SectionEmpty({ children }: { children: ReactNode }) {
	return (
		<Typography
			color="textSecondary"
			sx={{ px: { xs: 2, sm: 3 }, pt: 1, pb: 3 }}
		>
			{children}
		</Typography>
	);
}
