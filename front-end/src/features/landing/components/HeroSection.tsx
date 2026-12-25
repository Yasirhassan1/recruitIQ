import ArrowForward from "@mui/icons-material/ArrowForward";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router";
import { registerPath } from "../../../app/paths";
import { ProductPreview } from "./ProductPreview";

const ENTER_ANIMATION = {
	"@keyframes heroEnter": {
		from: { opacity: 0, transform: "translateY(12px)" },
		to: { opacity: 1, transform: "none" },
	},
	animation: "heroEnter 700ms ease both",
	"@media (prefers-reduced-motion: reduce)": { animation: "none" },
} as const;

export function HeroSection() {
	return (
		<Box
			component="section"
			aria-labelledby="hero-title"
			sx={{ position: "relative", overflow: "hidden", isolation: "isolate" }}
		>
			{/* A faint grid that fades out from the top, with one soft brand glow. */}
			<Box
				aria-hidden
				sx={(theme) => ({
					position: "absolute",
					inset: 0,
					zIndex: -1,
					backgroundImage: `linear-gradient(${theme.vars.palette.divider} 1px, transparent 1px), linear-gradient(90deg, ${theme.vars.palette.divider} 1px, transparent 1px)`,
					backgroundSize: "48px 48px",
					maskImage:
						"radial-gradient(ellipse 80% 60% at 50% 0%, black 40%, transparent 100%)",
					"&::after": {
						content: '""',
						position: "absolute",
						top: -200,
						left: "50%",
						width: 900,
						height: 600,
						transform: "translateX(-50%)",
						background: `radial-gradient(closest-side, rgba(${theme.vars.palette.primary.mainChannel} / 0.18), transparent)`,
					},
				})}
			/>
			<Container
				maxWidth="lg"
				sx={{ pt: { xs: 7, md: 12 }, pb: { xs: 9, md: 14 } }}
			>
				<Box
					sx={{
						display: "grid",
						gap: { xs: 7, md: 8 },
						gridTemplateColumns: {
							xs: "1fr",
							md: "minmax(0, 7fr) minmax(0, 5fr)",
						},
						alignItems: "center",
					}}
				>
					<Stack
						spacing={3}
						sx={{ alignItems: "flex-start", ...ENTER_ANIMATION }}
					>
						<Box
							sx={{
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
							AI-assisted screening, human decisions
						</Box>
						<Typography
							id="hero-title"
							variant="h1"
							sx={{
								fontSize: { xs: "2.5rem", sm: "3.25rem", md: "4rem" },
								lineHeight: 1.05,
								letterSpacing: "-0.035em",
							}}
						>
							Hire on evidence,{" "}
							<Box component="span" sx={{ color: "primary.main" }}>
								not keywords.
							</Box>
						</Typography>
						<Typography
							sx={{
								color: "text.secondary",
								fontSize: { xs: "1.0625rem", md: "1.25rem" },
								maxWidth: 560,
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
								sx={{ px: 3 }}
							>
								Start hiring
							</Button>
							<Button
								component={RouterLink}
								to={registerPath("candidate")}
								variant="outlined"
								size="large"
								sx={{ px: 3 }}
							>
								Find a job
							</Button>
						</Stack>
						<Typography variant="body2" sx={{ color: "text.secondary" }}>
							One account per person. Choose recruiter or candidate when you
							sign up.
						</Typography>
					</Stack>
					<Box sx={{ ...ENTER_ANIMATION, animationDelay: "150ms" }}>
						<ProductPreview />
					</Box>
				</Box>
			</Container>
		</Box>
	);
}
