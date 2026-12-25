import MenuIcon from "@mui/icons-material/Menu";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import { useTheme } from "@mui/material/styles";
import Toolbar from "@mui/material/Toolbar";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useState } from "react";
import { NavLink, Outlet } from "react-router";
import { useCurrentUser } from "../../features/auth/context/useAuth";
import { ColorModeToggle } from "../../theme/ColorModeToggle";
import { Logo } from "../brand/Logo";
import { NAV_ITEMS } from "./navigation";
import { UserMenu } from "./UserMenu";

const DRAWER_WIDTH = 260;

function SidebarContent({ onNavigate }: { onNavigate: () => void }) {
	const user = useCurrentUser();

	return (
		<>
			<Toolbar>
				<Logo />
			</Toolbar>
			<Box component="nav" aria-label="Main navigation" sx={{ px: 1.5, py: 1 }}>
				<List disablePadding>
					{NAV_ITEMS[user.role].map(({ label, path, icon: Icon, end }) => (
						<ListItemButton
							key={path}
							component={NavLink}
							to={path}
							end={end}
							onClick={onNavigate}
							sx={{
								borderRadius: 1,
								mb: 0.5,
								color: "text.secondary",
								"&.active": {
									bgcolor: "action.selected",
									color: "primary.main",
									"& .MuiListItemIcon-root": { color: "primary.main" },
								},
							}}
						>
							<ListItemIcon sx={{ minWidth: 36 }}>
								<Icon fontSize="small" />
							</ListItemIcon>
							<ListItemText
								primary={label}
								slotProps={{
									primary: { sx: { fontWeight: 600, fontSize: 14 } },
								}}
							/>
						</ListItemButton>
					))}
				</List>
			</Box>
		</>
	);
}

/** Signed-in layout: responsive sidebar, top bar and the routed page. */
export function AppShell() {
	const theme = useTheme();
	const isDesktop = useMediaQuery(theme.breakpoints.up("md"));
	const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
	const closeMobileNav = () => setIsMobileNavOpen(false);

	return (
		<Box sx={{ display: "flex", minHeight: "100vh" }}>
			<AppBar
				position="fixed"
				sx={{
					width: { md: `calc(100% - ${DRAWER_WIDTH}px)` },
					ml: { md: `${DRAWER_WIDTH}px` },
					borderBottom: 1,
					borderColor: "divider",
					bgcolor: "background.paper",
				}}
			>
				<Toolbar sx={{ gap: 1 }}>
					{!isDesktop && (
						<IconButton
							aria-label="Open navigation"
							edge="start"
							onClick={() => setIsMobileNavOpen(true)}
						>
							<MenuIcon />
						</IconButton>
					)}
					<Box sx={{ flex: 1 }} />
					<ColorModeToggle />
					<UserMenu />
				</Toolbar>
			</AppBar>

			<Drawer
				variant={isDesktop ? "permanent" : "temporary"}
				open={isDesktop || isMobileNavOpen}
				onClose={closeMobileNav}
				sx={{
					width: { md: DRAWER_WIDTH },
					flexShrink: 0,
					"& .MuiDrawer-paper": {
						width: DRAWER_WIDTH,
						boxSizing: "border-box",
					},
				}}
			>
				<SidebarContent onNavigate={closeMobileNav} />
			</Drawer>

			<Box
				component="main"
				sx={{ flexGrow: 1, minWidth: 0, p: { xs: 2, sm: 3, md: 4 } }}
			>
				<Toolbar />
				<Outlet />
			</Box>
		</Box>
	);
}
