import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { PRINCIPLES, SECTION_IDS } from "../content";
import { PHOTOS } from "../media/photos";
import { LandingSection } from "./LandingSection";
import { PhotoImage } from "./PhotoImage";
import { Reveal } from "./Reveal";

const PHOTO_SIZES = "(min-width: 1200px) 520px, (min-width: 900px) 44vw, 92vw";

export function PrinciplesSection() {
	return (
		<LandingSection
			id={SECTION_IDS.principles}
			labelledBy="principles-title"
			tinted
		>
			<Box
				sx={{
					display: "grid",
					gap: { xs: 5, md: 10 },
					alignItems: "center",
					gridTemplateColumns: {
						xs: "minmax(0, 1fr)",
						md: "minmax(0, 1fr) minmax(0, 1fr)",
					},
				}}
			>
				<Reveal>
					<Box
						sx={{
							aspectRatio: { xs: "3 / 2", md: "4 / 5" },
							borderRadius: 4,
							overflow: "hidden",
							border: 1,
							borderColor: "divider",
						}}
					>
						<PhotoImage photo={PHOTOS.team} sizes={PHOTO_SIZES} />
					</Box>
				</Reveal>
				<Box>
					<Typography
						component="p"
						variant="overline"
						sx={{
							color: "primary.main",
							fontWeight: 700,
							letterSpacing: "0.12em",
						}}
					>
						Principles
					</Typography>
					<Typography
						id="principles-title"
						variant="h2"
						sx={{
							fontSize: { xs: "1.75rem", md: "2.5rem" },
							lineHeight: 1.15,
							letterSpacing: "-0.03em",
							mt: 1,
							mb: 2,
						}}
					>
						Decision support, not decision making
					</Typography>
					<Typography
						sx={{
							color: "text.secondary",
							fontSize: { md: "1.0625rem" },
							mb: 5,
						}}
					>
						Automation should make hiring clearer and fairer, never take people
						out of it.
					</Typography>
					<Stack spacing={4}>
						{PRINCIPLES.map((principle, index) => (
							<Reveal key={principle.title} delay={index * 100}>
								<Box
									sx={{ borderLeft: 2, borderColor: "primary.main", pl: 2.5 }}
								>
									<Typography
										variant="h3"
										sx={{ fontSize: "1.125rem", mb: 0.75 }}
									>
										{principle.title}
									</Typography>
									<Typography
										sx={{ color: "text.secondary", lineHeight: 1.65 }}
									>
										{principle.description}
									</Typography>
								</Box>
							</Reveal>
						))}
					</Stack>
				</Box>
			</Box>
		</LandingSection>
	);
}
