import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Toolbar from "@mui/material/Toolbar";
import useScrollTrigger from "@mui/material/useScrollTrigger";
import { Link as RouterLink } from "react-router";
import { PATHS, registerPath } from "../../../app/paths";
import { Logo } from "../../../components/brand/Logo";
import { ColorModeToggle } from "../../../theme/ColorModeToggle";
import { NAV_LINKS } from "../content";

export const HEADER_HEIGHT = 68;
const SCROLLED_THRESHOLD = 8;

export function LandingHeader() {
	// Transparent over the hero; a frosted bar with a border once scrolled.
	const scrolled = useScrollTrigger({
		disableHysteresis: true,
		threshold: SCROLLED_THRESHOLD,
	});

	return (
		<AppBar
			position="sticky"
			sx={(theme) => ({
				bgcolor: scrolled
					? `rgba(${theme.vars.palette.background.defaultChannel} / 0.8)`
					: "transparent",
				backdropFilter: scrolled ? "blur(12px)" : "none",
				borderBottom: 1,
				borderColor: scrolled ? "divider" : "transparent",
				transition: "background-color 200ms ease, border-color 200ms ease",
			})}
		>
			<Container maxWidth="lg">
				<Toolbar
					disableGutters
					sx={{ minHeight: { xs: HEADER_HEIGHT }, gap: 2 }}
				>
					<Link
						component={RouterLink}
						to={PATHS.home}
						underline="none"
						aria-label="RecruitIQ home"
					>
						<Logo />
					</Link>
					<Box
						component="nav"
						aria-label="Page sections"
						sx={{ display: { xs: "none", md: "flex" }, gap: 0.5, mx: "auto" }}
					>
						{NAV_LINKS.map((link) => (
							<Button
								key={link.sectionId}
								href={`#${link.sectionId}`}
								color="inherit"
								sx={{
									color: "text.secondary",
									"&:hover": { color: "text.primary" },
								}}
							>
								{link.label}
							</Button>
						))}
					</Box>
					<Stack
						direction="row"
						spacing={1}
						sx={{ alignItems: "center", ml: { xs: "auto", md: 0 } }}
					>
						<ColorModeToggle />
						<Button component={RouterLink} to={PATHS.login} color="inherit">
							Sign in
						</Button>
						<Button
							component={RouterLink}
							to={registerPath()}
							variant="contained"
							sx={{ display: { xs: "none", sm: "inline-flex" } }}
						>
							Get started
						</Button>
					</Stack>
				</Toolbar>
			</Container>
		</AppBar>
	);
}
