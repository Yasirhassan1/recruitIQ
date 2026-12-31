import ArrowForward from "@mui/icons-material/ArrowForward";
import CheckCircleOutlined from "@mui/icons-material/CheckCircleOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router";
import { registerPath } from "../../../app/paths";
import { AUDIENCES, type Audience, SECTION_IDS } from "../content";
import { LandingSection } from "./LandingSection";
import { PhotoImage } from "./PhotoImage";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const PHOTO_SIZES = "(min-width: 1200px) 552px, (min-width: 900px) 46vw, 92vw";
const PHOTO_RATIO = "16 / 9";

function AudienceCard({
	audience,
	featured,
}: {
	audience: Audience;
	featured: boolean;
}) {
	const titleId = `audience-${audience.role}-title`;
	return (
		<Card
			component="article"
			aria-labelledby={titleId}
			sx={{
				height: "100%",
				display: "flex",
				flexDirection: "column",
				borderColor: featured ? "primary.main" : "divider",
				borderRadius: 4,
			}}
		>
			<Box sx={{ aspectRatio: PHOTO_RATIO, overflow: "hidden" }}>
				<PhotoImage photo={audience.photo} sizes={PHOTO_SIZES} />
			</Box>
			<Box
				sx={{
					p: { xs: 3, md: 4.5 },
					display: "flex",
					flexDirection: "column",
					flex: 1,
				}}
			>
				<Typography
					variant="overline"
					sx={{
						color: "primary.main",
						fontWeight: 700,
						letterSpacing: "0.12em",
					}}
				>
					{audience.eyebrow}
				</Typography>
				<Typography
					id={titleId}
					variant="h3"
					sx={{ fontSize: { xs: "1.375rem", md: "1.625rem" }, mt: 1, mb: 3 }}
				>
					{audience.title}
				</Typography>
				<Stack
					component="ul"
					spacing={1.75}
					sx={{ listStyle: "none", m: 0, p: 0, mb: 4 }}
				>
					{audience.points.map((point) => (
						<Stack component="li" key={point} direction="row" spacing={1.5}>
							<CheckCircleOutlined
								aria-hidden
								fontSize="small"
								sx={{ color: "primary.main", mt: 0.25 }}
							/>
							<Typography>{point}</Typography>
						</Stack>
					))}
				</Stack>
				<Box sx={{ mt: "auto" }}>
					<Button
						component={RouterLink}
						to={registerPath(audience.role)}
						variant={featured ? "contained" : "outlined"}
						size="large"
						endIcon={<ArrowForward />}
					>
						{audience.cta}
					</Button>
				</Box>
			</Box>
		</Card>
	);
}

export function AudienceSection() {
	return (
		<LandingSection id={SECTION_IDS.audiences} labelledBy="audiences-title">
			<SectionHeading
				id="audiences-title"
				eyebrow="Who it's for"
				title="Built for both sides of hiring"
				description="Recruiters and candidates each get a portal designed around what they need to do."
			/>
			<Box
				sx={{
					display: "grid",
					gap: 3,
					gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" },
				}}
			>
				{AUDIENCES.map((audience, index) => (
					<Reveal key={audience.role} delay={index * 100}>
						<AudienceCard audience={audience} featured={index === 0} />
					</Reveal>
				))}
			</Box>
		</LandingSection>
	);
}
