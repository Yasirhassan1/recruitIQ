import { useColorScheme } from "@mui/material/styles";
import type { ColorMode } from "./screens";

/** The colour mode on screen, resolving "system"; light until it is known. */
export function useResolvedColorMode(): ColorMode {
	const { mode, systemMode } = useColorScheme();
	const resolved = mode === "system" ? systemMode : mode;
	return resolved === "dark" ? "dark" : "light";
}
