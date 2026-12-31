import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import { FACTS } from "../content";

/** A row of plain facts about the product, under the hero. */
export function FactsStrip() {
	return (
		<Container maxWidth="lg">
			<Box
				component="ul"
				aria-label="RecruitIQ at a glance"
				sx={{
					listStyle: "none",
					m: 0,
					p: 0,
					py: { xs: 4, md: 5 },
					display: "grid",
					gap: { xs: 3, md: 0 },
					gridTemplateColumns: {
						xs: "repeat(2, minmax(0, 1fr))",
						md: "repeat(4, minmax(0, 1fr))",
					},
					borderBlock: 1,
					borderColor: "divider",
				}}
			>
				{FACTS.map((fact, index) => (
					<Box
						component="li"
						key={fact.label}
						sx={{
							px: { md: 3 },
							textAlign: { xs: "left", md: "center" },
							borderLeft: { md: index > 0 ? 1 : 0 },
							borderColor: { md: "divider" },
						}}
					>
						<Typography
							sx={{
								fontSize: { xs: "1.5rem", md: "1.875rem" },
								fontWeight: 700,
								letterSpacing: "-0.03em",
								fontVariantNumeric: "tabular-nums",
							}}
						>
							{fact.value}
						</Typography>
						<Typography variant="body2" sx={{ color: "text.secondary" }}>
							{fact.label}
						</Typography>
					</Box>
				))}
			</Box>
		</Container>
	);
}
