import CheckCircleOutlined from "@mui/icons-material/CheckCircleOutlined";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";
import { Logo } from "../../../components/brand/Logo";
import { ColorModeToggle } from "../../../theme/ColorModeToggle";

const HIGHLIGHTS = [
	"Resumes parsed into structured, searchable profiles",
	"Semantic matching that understands equivalent skills",
	"Transparent scores that show why a candidate ranks",
] as const;

const FORM_MAX_WIDTH = 420;

type AuthLayoutProps = {
	title: string;
	subtitle: string;
	children: ReactNode;
	footer: ReactNode;
};

export function AuthLayout({
	title,
	subtitle,
	children,
	footer,
}: AuthLayoutProps) {
	return (
		<Box
			sx={{
				minHeight: "100vh",
				display: "grid",
				gridTemplateColumns: { xs: "1fr", md: "minmax(0, 5fr) minmax(0, 6fr)" },
			}}
		>
			<Box
				component="aside"
				sx={{
					display: { xs: "none", md: "flex" },
					flexDirection: "column",
					justifyContent: "space-between",
					p: 6,
					bgcolor: "primary.dark",
					color: "common.white",
				}}
			>
				<Logo inverted />
				<Stack spacing={4} sx={{ maxWidth: 440 }}>
					<Typography
						variant="h2"
						component="p"
						sx={{ color: "inherit", lineHeight: 1.2 }}
					>
						Hire on evidence, not keywords.
					</Typography>
					<Stack
						component="ul"
						spacing={2}
						sx={{ listStyle: "none", m: 0, p: 0 }}
					>
						{HIGHLIGHTS.map((highlight) => (
							<Stack
								component="li"
								key={highlight}
								direction="row"
								spacing={1.5}
								sx={{ alignItems: "flex-start" }}
							>
								<CheckCircleOutlined
									fontSize="small"
									sx={{ mt: 0.25, opacity: 0.85 }}
								/>
								<Typography sx={{ opacity: 0.9 }}>{highlight}</Typography>
							</Stack>
						))}
					</Stack>
				</Stack>
				<Typography variant="body2" sx={{ opacity: 0.7 }}>
					AI recommendations support your hiring decisions. They never replace
					them.
				</Typography>
			</Box>

			<Box
				sx={{ display: "flex", flexDirection: "column", p: { xs: 3, sm: 4 } }}
			>
				<Box
					sx={{
						display: "flex",
						justifyContent: { xs: "space-between", md: "flex-end" },
						alignItems: "center",
					}}
				>
					<Box sx={{ display: { md: "none" } }}>
						<Logo />
					</Box>
					<ColorModeToggle />
				</Box>
				<Box sx={{ flex: 1, display: "grid", placeItems: "center", py: 4 }}>
					<Box
						component="main"
						sx={{ width: "100%", maxWidth: FORM_MAX_WIDTH }}
					>
						<Stack spacing={1} sx={{ mb: 4 }}>
							<Typography variant="h1">{title}</Typography>
							<Typography color="textSecondary">{subtitle}</Typography>
						</Stack>
						{children}
						<Box sx={{ mt: 3, textAlign: "center" }}>{footer}</Box>
					</Box>
				</Box>
			</Box>
		</Box>
	);
}
