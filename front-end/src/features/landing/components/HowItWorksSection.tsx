import ChevronRight from "@mui/icons-material/ChevronRight";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { PIPELINE_STAGES, SECTION_IDS, STEPS } from "../content";
import { LandingSection } from "./LandingSection";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const STAGGER_MS = 100;

function PipelineStrip() {
	return (
		<Stack
			direction="row"
			aria-label="Hiring stages"
			component="ol"
			sx={{
				listStyle: "none",
				m: 0,
				p: 0,
				mt: { xs: 6, md: 8 },
				flexWrap: "wrap",
				justifyContent: "center",
				alignItems: "center",
				gap: 1,
			}}
		>
			{PIPELINE_STAGES.map((stage, index) => (
				<Stack
					component="li"
					key={stage}
					direction="row"
					sx={{ alignItems: "center", gap: 1 }}
				>
					<Box
						sx={{
							px: 2,
							py: 0.75,
							borderRadius: 999,
							border: 1,
							borderColor:
								index === PIPELINE_STAGES.length - 1
									? "primary.main"
									: "divider",
							color:
								index === PIPELINE_STAGES.length - 1
									? "primary.main"
									: "text.primary",
							bgcolor: "background.paper",
							typography: "body2",
							fontWeight: 600,
						}}
					>
						{stage}
					</Box>
					{index < PIPELINE_STAGES.length - 1 && (
						<ChevronRight
							aria-hidden
							fontSize="small"
							sx={{ color: "text.secondary" }}
						/>
					)}
				</Stack>
			))}
		</Stack>
	);
}

export function HowItWorksSection() {
	return (
		<LandingSection id={SECTION_IDS.howItWorks} labelledBy="how-title" tinted>
			<SectionHeading
				id="how-title"
				eyebrow="How it works"
				title="From job post to shortlist in three steps"
			/>
			<Box
				component="ol"
				sx={{
					listStyle: "none",
					m: 0,
					p: 0,
					display: "grid",
					gap: { xs: 4, md: 5 },
					gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
				}}
			>
				{STEPS.map((step, index) => (
					<Box component="li" key={step.title}>
						<Reveal delay={index * STAGGER_MS}>
							<Typography
								aria-hidden
								sx={{
									fontSize: "0.875rem",
									fontWeight: 700,
									color: "primary.main",
									fontVariantNumeric: "tabular-nums",
									pb: 2,
									mb: 2.5,
									borderBottom: 2,
									borderColor: "primary.main",
									width: "fit-content",
								}}
							>
								{String(index + 1).padStart(2, "0")}
							</Typography>
							<Typography variant="h3" sx={{ fontSize: "1.25rem", mb: 1 }}>
								{step.title}
							</Typography>
							<Typography sx={{ color: "text.secondary", lineHeight: 1.65 }}>
								{step.description}
							</Typography>
						</Reveal>
					</Box>
				))}
			</Box>
			<Reveal>
				<PipelineStrip />
			</Reveal>
		</LandingSection>
	);
}
