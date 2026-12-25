import DarkModeOutlined from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlined from "@mui/icons-material/LightModeOutlined";
import IconButton from "@mui/material/IconButton";
import { useColorScheme } from "@mui/material/styles";
import Tooltip from "@mui/material/Tooltip";

export function ColorModeToggle() {
	const { mode, systemMode, setMode } = useColorScheme();

	if (!mode) {
		return null;
	}

	const resolvedMode = mode === "system" ? systemMode : mode;
	const nextMode = resolvedMode === "dark" ? "light" : "dark";
	const label = `Switch to ${nextMode} mode`;

	return (
		<Tooltip title={label}>
			<IconButton aria-label={label} onClick={() => setMode(nextMode)}>
				{nextMode === "light" ? <LightModeOutlined /> : <DarkModeOutlined />}
			</IconButton>
		</Tooltip>
	);
}
