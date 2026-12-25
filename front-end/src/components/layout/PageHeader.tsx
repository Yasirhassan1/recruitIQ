import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";

type PageHeaderProps = {
	title: string;
	description?: string;
	/** Buttons shown on the right (below the title on small screens). */
	actions?: ReactNode;
	/** Shown above the title, e.g. a back link. */
	eyebrow?: ReactNode;
};

export function PageHeader({
	title,
	description,
	actions,
	eyebrow,
}: PageHeaderProps) {
	return (
		<Stack
			direction={{ xs: "column", sm: "row" }}
			spacing={2}
			sx={{
				mb: 4,
				justifyContent: "space-between",
				alignItems: { xs: "stretch", sm: "flex-end" },
			}}
		>
			<Stack spacing={0.5} sx={{ minWidth: 0 }}>
				{eyebrow}
				<Typography
					variant="h2"
					component="h1"
					sx={{ overflowWrap: "anywhere" }}
				>
					{title}
				</Typography>
				{description && (
					<Typography color="textSecondary">{description}</Typography>
				)}
			</Stack>
			{actions && (
				<Box
					sx={{
						display: "flex",
						gap: 1,
						flexShrink: 0,
						flexWrap: "wrap",
						alignItems: "center",
					}}
				>
					{actions}
				</Box>
			)}
		</Stack>
	);
}
