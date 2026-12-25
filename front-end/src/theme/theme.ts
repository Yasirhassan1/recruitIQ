// Types `theme.vars`, which exists because the theme enables CSS variables.

import { alpha, createTheme } from "@mui/material/styles";
import type {} from "@mui/material/themeCssVarsAugmentation";

/** Design tokens. Components read these through the theme, never directly. */
const tokens = {
	brand: {
		main: "#3B5BDB",
		light: "#5C7CFA",
		dark: "#2F4AB8",
	},
	neutral: {
		50: "#F8F9FB",
		100: "#F1F3F7",
		200: "#E4E7EE",
		300: "#CDD2DC",
		500: "#6B7280",
		700: "#374151",
		800: "#1F2430",
		900: "#151821",
		950: "#0E1016",
	},
	radius: 10,
	fontFamily:
		'"Inter Variable", "Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
} as const;

export const theme = createTheme({
	cssVariables: { colorSchemeSelector: "class" },
	colorSchemes: {
		light: {
			palette: {
				primary: { ...tokens.brand, contrastText: "#FFFFFF" },
				background: { default: tokens.neutral[50], paper: "#FFFFFF" },
				text: { primary: tokens.neutral[900], secondary: tokens.neutral[500] },
				divider: tokens.neutral[200],
			},
		},
		dark: {
			palette: {
				primary: {
					main: tokens.brand.light,
					light: "#748FFC",
					dark: tokens.brand.main,
					contrastText: "#FFFFFF",
				},
				background: {
					default: tokens.neutral[950],
					paper: tokens.neutral[900],
				},
				text: { primary: "#E6E8EE", secondary: "#9AA1B0" },
				divider: alpha("#FFFFFF", 0.08),
			},
		},
	},
	shape: { borderRadius: tokens.radius },
	typography: {
		fontFamily: tokens.fontFamily,
		h1: { fontSize: "2rem", fontWeight: 700, letterSpacing: "-0.02em" },
		h2: { fontSize: "1.75rem", fontWeight: 700, letterSpacing: "-0.02em" },
		h3: { fontSize: "1.5rem", fontWeight: 650, letterSpacing: "-0.015em" },
		h4: { fontSize: "1.25rem", fontWeight: 650, letterSpacing: "-0.01em" },
		h5: { fontSize: "1.125rem", fontWeight: 600 },
		h6: { fontSize: "1rem", fontWeight: 600 },
		button: { textTransform: "none", fontWeight: 600 },
	},
	components: {
		MuiButton: {
			defaultProps: { disableElevation: true },
			styleOverrides: { root: { paddingBlock: 8 } },
		},
		MuiPaper: {
			defaultProps: { elevation: 0 },
		},
		MuiCard: {
			defaultProps: { variant: "outlined" },
		},
		MuiTextField: {
			defaultProps: { fullWidth: true },
		},
		MuiAppBar: {
			defaultProps: { elevation: 0, color: "inherit" },
		},
		MuiTooltip: {
			defaultProps: { arrow: true },
		},
	},
});
