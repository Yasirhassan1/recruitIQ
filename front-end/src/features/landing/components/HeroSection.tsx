import ArrowForward from "@mui/icons-material/ArrowForward";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router";
import { registerPath } from "../../../app/paths";
import { ScreenFrame } from "./ScreenFrame";
import { ScreenImage } from "./ScreenImage";

const ENTER_ANIMATION = {
	"@keyframes heroEnter": {
		from: { opacity: 0, transform: "translateY(16px)" },
		to: { opacity: 1, transform: "none" },
	},
	animation: "heroEnter 800ms cubic-bezier(0.2, 0.7, 0.2, 1) both",
	"@media (prefers-reduced-motion: reduce)": { animation: "none" },
} as const;

/** How wide the screenshot shows: the container, capped at 1152px. */
const HERO_IMAGE_SIZES = "(min-width: 1200px) 1152px, 94vw";
const FLOATING_CARD_WIDTH = 300;

export function HeroSection() {
	return (
		<Box
			component="section"
			aria-labelledby="hero-title"
			sx={{ position: "relative", overflow: "hidden", isolation: "isolate" }}
		>
			{/* A faint grid that fades out, under one soft brand glow. */}
			<Box
				aria-hidden
				sx={(theme) => ({
					position: "absolute",
					inset: 0,
					zIndex: -1,
					backgroundImage: `linear-gradient(${theme.vars.palette.divider} 1px, transparent 1px), linear-gradient(90deg, ${theme.vars.palette.divider} 1px, transparent 1px)`,
					backgroundSize: "56px 56px",
					maskImage:
						"radial-gradient(ellipse 70% 55% at 50% 0%, black 30%, transparent 100%)",
					"&::after": {
						content: '""',
						position: "absolute",
						top: -260,
						left: "50%",
						width: 1100,
						height: 760,
						transform: "translateX(-50%)",
						background: `radial-gradient(closest-side, rgba(${theme.vars.palette.primary.mainChannel} / 0.22), transparent)`,
					},
				})}
			/>
			<Container maxWidth="lg" sx={{ pt: { xs: 7, md: 11 } }}>
				<Stack
					spacing={3}
					sx={{
						alignItems: "center",
						textAlign: "center",
						maxWidth: 880,
						mx: "auto",
						...ENTER_ANIMATION,
					}}
				>
					<Stack
						direction="row"
						spacing={1}
						sx={{
							alignItems: "center",
							px: 1.5,
							py: 0.5,
							borderRadius: 999,
							border: 1,
							borderColor: "divider",
							bgcolor: "background.paper",
							typography: "body2",
							fontWeight: 600,
							color: "text.secondary",
						}}
					>
						<Box
							aria-hidden
							sx={{
								width: 8,
								height: 8,
								borderRadius: "50%",
								bgcolor: "success.main",
							}}
						/>
						<span>AI-assisted screening, human decisions</span>
					</Stack>
					<Typography
						id="hero-title"
						variant="h1"
						sx={{
							fontSize: { xs: "2.625rem", sm: "3.5rem", md: "4.5rem" },
							lineHeight: 1.02,
							letterSpacing: "-0.045em",
						}}
					>
						Hire on evidence,{" "}
						<Box
							component="span"
							sx={(theme) => ({
								backgroundImage: `linear-gradient(100deg, ${theme.vars.palette.primary.main}, ${theme.vars.palette.primary.light})`,
								backgroundClip: "text",
								color: "transparent",
								// Keeps the phrase together: "not" alone on a line reads badly.
								whiteSpace: "nowrap",
							})}
						>
							not keywords.
						</Box>
					</Typography>
					<Typography
						sx={{
							color: "text.secondary",
							fontSize: { xs: "1.0625rem", md: "1.25rem" },
							maxWidth: 640,
							lineHeight: 1.6,
						}}
					>
						RecruitIQ reads every resume, matches candidates to roles by
						meaning, and shows exactly why each one ranks where they do. Your
						team decides faster, with reasons it can stand behind.
					</Typography>
					<Stack
						direction={{ xs: "column", sm: "row" }}
						spacing={1.5}
						sx={{ width: { xs: "100%", sm: "auto" }, pt: 1 }}
					>
						<Button
							component={RouterLink}
							to={registerPath("recruiter")}
							variant="contained"
							size="large"
							endIcon={<ArrowForward />}
							sx={{ px: 3.5, py: 1.25 }}
						>
							Start hiring
						</Button>
						<Button
							component={RouterLink}
							to={registerPath("candidate")}
							variant="outlined"
							size="large"
							sx={{ px: 3.5, py: 1.25, bgcolor: "background.paper" }}
						>
							Find a job
						</Button>
					</Stack>
					<Typography variant="body2" sx={{ color: "text.secondary" }}>
						One account per person. Choose recruiter or candidate when you sign
						up.
					</Typography>
				</Stack>

				<Box
					sx={{
						position: "relative",
						mt: { xs: 7, md: 10 },
						mx: "auto",
						maxWidth: 1152,
						...ENTER_ANIMATION,
						animationDelay: "180ms",
						// Fades the bottom of the screenshot into the next section.
						maskImage:
							"linear-gradient(to bottom, black 72%, transparent 100%)",
					}}
				>
					<ScreenFrame windowBar>
						<ScreenImage
							name="recruiterDashboard"
							alt="Example: a recruiter's dashboard with open jobs, applicants per pipeline stage, and the top AI matches still waiting for review."
							sizes={HERO_IMAGE_SIZES}
							priority
						/>
					</ScreenFrame>
					<Box
						sx={(theme) => ({
							display: { xs: "none", md: "block" },
							position: "absolute",
							right: { md: -16, lg: -40 },
							top: "30%",
							width: FLOATING_CARD_WIDTH,
							borderRadius: 3,
							overflow: "hidden",
							border: 1,
							borderColor: "divider",
							bgcolor: "background.paper",
							boxShadow: `0 32px 80px -24px rgba(${theme.vars.palette.common.onBackgroundChannel} / 0.35)`,
						})}
					>
						<ScreenImage
							name="match"
							alt="Example: one candidate's match explained, with an overall score of 91 and sub-scores for skills, experience, education and profile relevance."
							sizes={`${FLOATING_CARD_WIDTH}px`}
							cropRatio={440 / 520}
						/>
					</Box>
				</Box>
			</Container>
		</Box>
	);
}
