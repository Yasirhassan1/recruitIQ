import Logout from "@mui/icons-material/Logout";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Typography from "@mui/material/Typography";
import { useId, useState } from "react";
import { Link as RouterLink } from "react-router";
import { getSettingsPath } from "../../app/paths";
import { useAuth, useCurrentUser } from "../../features/auth/context/useAuth";
import type { UserRole } from "../../features/auth/types";

const ROLE_LABELS: Record<UserRole, string> = {
	candidate: "Candidate",
	recruiter: "Recruiter",
};
const AVATAR_SIZE = 34;

export function getInitials(fullName: string): string {
	const parts = fullName.trim().split(/\s+/).filter(Boolean);
	const first = parts[0]?.[0] ?? "";
	const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
	return (first + last).toUpperCase();
}

export function UserMenu() {
	const user = useCurrentUser();
	const { logout } = useAuth();
	const [anchor, setAnchor] = useState<HTMLElement | null>(null);
	const menuId = useId();
	const isOpen = anchor !== null;

	return (
		<>
			<IconButton
				aria-label="Account menu"
				aria-controls={isOpen ? menuId : undefined}
				aria-haspopup="true"
				aria-expanded={isOpen}
				onClick={(event) => setAnchor(event.currentTarget)}
			>
				<Avatar
					sx={{
						width: AVATAR_SIZE,
						height: AVATAR_SIZE,
						fontSize: 14,
						bgcolor: "primary.main",
					}}
				>
					{getInitials(user.fullName)}
				</Avatar>
			</IconButton>
			<Menu
				id={menuId}
				anchorEl={anchor}
				open={isOpen}
				onClose={() => setAnchor(null)}
				anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
				transformOrigin={{ vertical: "top", horizontal: "right" }}
				slotProps={{
					paper: { variant: "outlined", sx: { minWidth: 240, mt: 1 } },
				}}
			>
				<Box sx={{ px: 2, py: 1.5 }}>
					<Typography sx={{ fontWeight: 600 }}>{user.fullName}</Typography>
					<Typography variant="body2" color="textSecondary" noWrap>
						{user.email}
					</Typography>
					<Typography
						variant="caption"
						color="primary"
						sx={{ fontWeight: 600 }}
					>
						{ROLE_LABELS[user.role]}
					</Typography>
				</Box>
				<Divider />
				<MenuItem
					component={RouterLink}
					to={getSettingsPath(user.role)}
					onClick={() => setAnchor(null)}
				>
					<ListItemIcon>
						<SettingsOutlined fontSize="small" />
					</ListItemIcon>
					Settings
				</MenuItem>
				<MenuItem onClick={logout}>
					<ListItemIcon>
						<Logout fontSize="small" />
					</ListItemIcon>
					Sign out
				</MenuItem>
			</Menu>
		</>
	);
}
