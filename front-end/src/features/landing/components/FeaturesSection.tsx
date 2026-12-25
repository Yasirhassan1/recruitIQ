import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Typography from "@mui/material/Typography";
import { FEATURES, SECTION_IDS } from "../content";
import { LandingSection } from "./LandingSection";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const STAGGER_MS = 80;

export function FeaturesSection() {
	return (
		<LandingSection id={SECTION_IDS.features} labelledBy="features-title">
			<SectionHeading
				id="features-title"
				eyebrow="Features"
				title="Everything you need to screen with confidence"
				description="From the moment a resume arrives to the day you make an offer, every step is structured, searchable and explained."
			/>
			<Box
				sx={{
					display: "grid",
					gap: 2.5,
					gridTemplateColumns: {
						xs: "1fr",
						sm: "repeat(2, 1fr)",
						lg: "repeat(4, 1fr)",
					},
				}}
			>
				{FEATURES.map(({ title, description, icon: Icon }, index) => (
					<Reveal key={title} delay={index * STAGGER_MS}>
						<Card
							component="article"
							sx={{
								height: "100%",
								p: 3,
								transition: "border-color 200ms ease, transform 200ms ease",
								"&:hover": {
									borderColor: "primary.main",
									transform: "translateY(-2px)",
								},
								"@media (prefers-reduced-motion: reduce)": {
									"&:hover": { transform: "none" },
								},
							}}
						>
							<Box
								aria-hidden
								sx={(theme) => ({
									width: 44,
									height: 44,
									mb: 2.5,
									borderRadius: 2,
									display: "grid",
									placeItems: "center",
									color: "primary.main",
									bgcolor: `rgba(${theme.vars.palette.primary.mainChannel} / 0.12)`,
								})}
							>
								<Icon />
							</Box>
							<Typography variant="h3" sx={{ fontSize: "1.0625rem", mb: 1 }}>
								{title}
							</Typography>
							<Typography
								variant="body2"
								sx={{ color: "text.secondary", lineHeight: 1.65 }}
							>
								{description}
							</Typography>
						</Card>
					</Reveal>
				))}
			</Box>
		</LandingSection>
	);
}
