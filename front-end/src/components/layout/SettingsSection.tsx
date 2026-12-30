import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Typography from "@mui/material/Typography";
import { type ReactNode, useId } from "react";

type SettingsSectionProps = {
	title: string;
	description: string;
	children: ReactNode;
};

/** A titled card on a settings page: the explanation beside the form on wide
 * screens, above it on narrow ones. */
export function SettingsSection({
	title,
	description,
	children,
}: SettingsSectionProps) {
	const titleId = useId();
	return (
		<Card component="section" aria-labelledby={titleId}>
			<Box
				sx={{
					display: "grid",
					gap: { xs: 2.5, md: 4 },
					gridTemplateColumns: {
						xs: "minmax(0, 1fr)",
						md: "minmax(0, 1fr) minmax(0, 2fr)",
					},
					p: { xs: 2.5, sm: 3 },
				}}
			>
				<Box>
					<Typography id={titleId} variant="h5" component="h2" sx={{ mb: 0.5 }}>
						{title}
					</Typography>
					<Typography variant="body2" color="textSecondary">
						{description}
					</Typography>
				</Box>
				<Box sx={{ minWidth: 0 }}>{children}</Box>
			</Box>
		</Card>
	);
}
