import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { PRINCIPLES, SECTION_IDS } from "../content";
import { LandingSection } from "./LandingSection";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

export function PrinciplesSection() {
	return (
		<LandingSection
			id={SECTION_IDS.principles}
			labelledBy="principles-title"
			tinted
		>
			<SectionHeading
				id="principles-title"
				eyebrow="Principles"
				title="Decision support, not decision making"
				description="Automation should make hiring clearer and fairer, never take people out of it."
			/>
			<Box
				sx={{
					display: "grid",
					gap: { xs: 4, md: 6 },
					gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
				}}
			>
				{PRINCIPLES.map((principle, index) => (
					<Reveal key={principle.title} delay={index * 100}>
						<Box sx={{ borderLeft: 2, borderColor: "primary.main", pl: 2.5 }}>
							<Typography variant="h3" sx={{ fontSize: "1.125rem", mb: 1 }}>
								{principle.title}
							</Typography>
							<Typography sx={{ color: "text.secondary", lineHeight: 1.65 }}>
								{principle.description}
							</Typography>
						</Box>
					</Reveal>
				))}
			</Box>
		</LandingSection>
	);
}
