import CheckOutlined from "@mui/icons-material/CheckOutlined";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { FEATURES, type Feature, SECTION_IDS } from "../content";
import { SCREENS } from "../media/screens";
import { LandingSection } from "./LandingSection";
import { Reveal } from "./Reveal";
import { ScreenFrame } from "./ScreenFrame";
import { ScreenImage } from "./ScreenImage";
import { SectionHeading } from "./SectionHeading";

/** Panels (one drawer wide) show narrower than whole pages. */
const PANEL_MAX_WIDTH = 420;
const PAGE_IMAGE_SIZES =
	"(min-width: 1200px) 680px, (min-width: 900px) 56vw, 92vw";
const PANEL_IMAGE_SIZES = `(min-width: 600px) ${PANEL_MAX_WIDTH}px, 84vw`;

function FeatureVisual({ feature }: { feature: Feature }) {
	const isPanel = SCREENS[feature.screen].width < SCREENS.applicants.width;
	return (
		<Box
			sx={(theme) => ({
				position: "relative",
				borderRadius: 4,
				p: { xs: 2, sm: 4 },
				display: "flex",
				justifyContent: "center",
				overflow: "hidden",
				bgcolor: `rgba(${theme.vars.palette.primary.mainChannel} / 0.06)`,
				backgroundImage: `radial-gradient(ellipse 80% 70% at 100% 0%, rgba(${theme.vars.palette.primary.mainChannel} / 0.16), transparent)`,
				border: 1,
				borderColor: "divider",
			})}
		>
			<Box sx={{ width: "100%", maxWidth: isPanel ? PANEL_MAX_WIDTH : "none" }}>
				<ScreenFrame windowBar={!isPanel}>
					<ScreenImage
						name={feature.screen}
						alt={feature.alt}
						sizes={isPanel ? PANEL_IMAGE_SIZES : PAGE_IMAGE_SIZES}
						cropRatio={feature.cropRatio}
						cropPosition={feature.cropPosition}
					/>
				</ScreenFrame>
			</Box>
		</Box>
	);
}

function FeatureRow({
	feature,
	flipped,
}: {
	feature: Feature;
	flipped: boolean;
}) {
	const Icon = feature.icon;
	return (
		<Box
			component="article"
			aria-labelledby={`feature-${feature.screen}`}
			sx={{
				display: "grid",
				gap: { xs: 4, md: 8 },
				alignItems: "center",
				gridTemplateColumns: {
					xs: "minmax(0, 1fr)",
					md: flipped
						? "minmax(0, 7fr) minmax(0, 5fr)"
						: "minmax(0, 5fr) minmax(0, 7fr)",
				},
			}}
		>
			<Box sx={{ order: { md: flipped ? 2 : 1 } }}>
				<Stack
					direction="row"
					spacing={1}
					sx={{ alignItems: "center", color: "primary.main", mb: 2 }}
				>
					<Icon fontSize="small" aria-hidden />
					<Typography
						variant="overline"
						sx={{ fontWeight: 700, letterSpacing: "0.12em", lineHeight: 1 }}
					>
						{feature.label}
					</Typography>
				</Stack>
				<Typography
					id={`feature-${feature.screen}`}
					variant="h3"
					sx={{
						fontSize: { xs: "1.625rem", md: "2.125rem" },
						lineHeight: 1.15,
						letterSpacing: "-0.03em",
						mb: 2,
					}}
				>
					{feature.title}
				</Typography>
				<Typography
					sx={{
						color: "text.secondary",
						fontSize: { md: "1.0625rem" },
						lineHeight: 1.7,
						mb: 3,
					}}
				>
					{feature.description}
				</Typography>
				<Stack
					component="ul"
					spacing={1.25}
					sx={{ listStyle: "none", m: 0, p: 0 }}
				>
					{feature.points.map((point) => (
						<Stack component="li" key={point} direction="row" spacing={1.25}>
							<Box
								aria-hidden
								sx={(theme) => ({
									flexShrink: 0,
									mt: 0.25,
									width: 20,
									height: 20,
									borderRadius: "50%",
									display: "grid",
									placeItems: "center",
									color: "primary.main",
									bgcolor: `rgba(${theme.vars.palette.primary.mainChannel} / 0.12)`,
								})}
							>
								<CheckOutlined sx={{ fontSize: 14 }} />
							</Box>
							<Typography>{point}</Typography>
						</Stack>
					))}
				</Stack>
			</Box>
			<Box sx={{ order: { md: flipped ? 1 : 2 }, minWidth: 0 }}>
				<FeatureVisual feature={feature} />
			</Box>
		</Box>
	);
}

export function FeaturesSection() {
	return (
		<LandingSection id={SECTION_IDS.features} labelledBy="features-title">
			<SectionHeading
				id="features-title"
				eyebrow="Features"
				title="Everything you need to screen with confidence"
				description="From the moment a resume arrives to the day you make an offer, every step is structured, searchable and explained. These are real screens from RecruitIQ, shown with sample data."
			/>
			<Stack spacing={{ xs: 10, md: 16 }}>
				{FEATURES.map((feature, index) => (
					<Reveal key={feature.screen}>
						<FeatureRow feature={feature} flipped={index % 2 === 1} />
					</Reveal>
				))}
			</Stack>
		</LandingSection>
	);
}
