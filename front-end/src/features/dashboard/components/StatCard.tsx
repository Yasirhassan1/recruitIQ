import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { type ReactNode, useId } from "react";

type StatCardProps = {
	label: string;
	/** Undefined while loading. */
	value: number | undefined;
	icon: ReactNode;
	caption?: string;
};

const numberFormatter = new Intl.NumberFormat();

/** One headline number for a dashboard's top row. */
export function StatCard({ label, value, icon, caption }: StatCardProps) {
	const labelId = useId();
	return (
		<Card
			component="section"
			aria-labelledby={labelId}
			aria-busy={value === undefined}
			sx={{ p: { xs: 2, sm: 2.5 } }}
		>
			<Stack direction="row" spacing={2} sx={{ alignItems: "flex-start" }}>
				<Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
					<Typography
						id={labelId}
						variant="body2"
						color="textSecondary"
						sx={{ fontWeight: 500 }}
					>
						{label}
					</Typography>
					<Typography
						variant="h3"
						component="p"
						sx={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}
					>
						{value === undefined ? (
							<Skeleton width={48} />
						) : (
							numberFormatter.format(value)
						)}
					</Typography>
					{caption && (
						<Typography variant="body2" color="textSecondary">
							{caption}
						</Typography>
					)}
				</Stack>
				<Box
					aria-hidden
					sx={{
						// Decorative; on phones the room goes to the caption instead.
						display: { xs: "none", sm: "grid" },
						placeItems: "center",
						width: 40,
						height: 40,
						flexShrink: 0,
						borderRadius: 2,
						color: "primary.main",
						bgcolor: (theme) =>
							`rgba(${theme.vars.palette.primary.mainChannel} / 0.12)`,
					}}
				>
					{icon}
				</Box>
			</Stack>
		</Card>
	);
}
