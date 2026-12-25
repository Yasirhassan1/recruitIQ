import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";
import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { NotificationProvider } from "../components/feedback/NotificationProvider";
import { AuthProvider } from "../features/auth/context/AuthProvider";
import { theme } from "../theme/theme";

type AppProvidersProps = {
	queryClient: QueryClient;
	children: ReactNode;
};

export function AppProviders({ queryClient, children }: AppProvidersProps) {
	return (
		<QueryClientProvider client={queryClient}>
			<ThemeProvider theme={theme} defaultMode="system">
				<CssBaseline enableColorScheme />
				<NotificationProvider>
					<AuthProvider>{children}</AuthProvider>
				</NotificationProvider>
			</ThemeProvider>
		</QueryClientProvider>
	);
}
