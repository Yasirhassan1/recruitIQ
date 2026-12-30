import type { SvgIconComponent } from "@mui/icons-material";
import AssignmentOutlined from "@mui/icons-material/AssignmentOutlined";
import DashboardOutlined from "@mui/icons-material/DashboardOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import PersonOutlineOutlined from "@mui/icons-material/PersonOutlineOutlined";
import TravelExploreOutlined from "@mui/icons-material/TravelExploreOutlined";
import WorkOutlineOutlined from "@mui/icons-material/WorkOutlineOutlined";
import { PATHS } from "../../app/paths";
import type { UserRole } from "../../features/auth/types";

export type NavItem = {
	label: string;
	path: string;
	icon: SvgIconComponent;
	/** Active only on this exact path, not on pages below it. */
	end?: boolean;
};

/** Sidebar entries per role. Add entries here as each module ships. */
export const NAV_ITEMS: Record<UserRole, readonly NavItem[]> = {
	recruiter: [
		{
			label: "Dashboard",
			path: PATHS.recruiterHome,
			icon: DashboardOutlined,
			end: true,
		},
		{ label: "Jobs", path: PATHS.recruiterJobs, icon: WorkOutlineOutlined },
	],
	candidate: [
		{
			label: "Dashboard",
			path: PATHS.candidateHome,
			icon: DashboardOutlined,
			end: true,
		},
		{ label: "Find jobs", path: PATHS.jobBoard, icon: TravelExploreOutlined },
		{
			label: "My applications",
			path: PATHS.myApplications,
			icon: AssignmentOutlined,
		},
		{ label: "Resumes", path: PATHS.resumes, icon: DescriptionOutlined },
		{
			label: "Profile",
			path: PATHS.candidateProfile,
			icon: PersonOutlineOutlined,
		},
	],
};
