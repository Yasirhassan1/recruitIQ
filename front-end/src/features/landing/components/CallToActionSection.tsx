import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { Link as RouterLink } from "react-router";
import { registerPath } from "../../../app/paths";
import { Reveal } from "./Reveal";

export function CallToActionSection() {
	return (
		<Box
			component="section"
			aria-labelledby="cta-title"
			sx={{ py: { xs: 9, md: 14 } }}
		>
			<Container maxWidth="lg">
				<Reveal>
					<Box
						sx={{
							position: "relative",
							overflow: "hidden",
							borderRadius: 4,
							px: { xs: 3, sm: 6 },
							py: { xs: 6, md: 9 },
							textAlign: "center",
							color: "common.white",
							bgcolor: "primary.dark",
							// One soft highlight keeps the band from looking flat.
							backgroundImage:
								"radial-gradient(ellipse 70% 90% at 50% 0%, rgba(255 255 255 / 0.14), transparent)",
						}}
					>
						<Typography
							id="cta-title"
							variant="h2"
							sx={{
								color: "inherit",
								fontSize: { xs: "1.875rem", md: "2.5rem" },
								mb: 2,
							}}
						>
							Ready to hire on evidence?
						</Typography>
						<Typography
							sx={{ opacity: 0.85, maxWidth: 520, mx: "auto", mb: 4 }}
						>
							Create your account in a minute. Post your first role, or find
							your next one.
						</Typography>
						<Stack
							direction={{ xs: "column", sm: "row" }}
							spacing={1.5}
							sx={{ justifyContent: "center" }}
						>
							<Button
								component={RouterLink}
								to={registerPath("recruiter")}
								size="large"
								variant="contained"
								sx={{
									px: 3,
									bgcolor: "common.white",
									color: "primary.dark",
									"&:hover": { bgcolor: "grey.100" },
								}}
							>
								Join as a recruiter
							</Button>
							<Button
								component={RouterLink}
								to={registerPath("candidate")}
								size="large"
								variant="outlined"
								sx={{
									px: 3,
									color: "common.white",
									borderColor: "rgba(255 255 255 / 0.5)",
									"&:hover": {
										borderColor: "common.white",
										bgcolor: "rgba(255 255 255 / 0.08)",
									},
								}}
							>
								Join as a candidate
							</Button>
						</Stack>
					</Box>
				</Reveal>
			</Container>
		</Box>
	);
}
