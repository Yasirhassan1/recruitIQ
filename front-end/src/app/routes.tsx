import type { RouteObject } from "react-router";
import { AppShell } from "../components/layout/AppShell";
import { AccountSettingsPage } from "../features/account/pages/AccountSettingsPage";
import { ApplicantsPage } from "../features/applicants/pages/ApplicantsPage";
import { MyApplicationsPage } from "../features/applications/pages/MyApplicationsPage";
import { LoginPage } from "../features/auth/pages/LoginPage";
import { RegisterPage } from "../features/auth/pages/RegisterPage";
import { GuestOnlyRoute } from "../features/auth/routes/GuestOnlyRoute";
import { ProtectedRoute } from "../features/auth/routes/ProtectedRoute";
import { CandidateDashboardPage } from "../features/dashboard/pages/CandidateDashboardPage";
import { RecruiterDashboardPage } from "../features/dashboard/pages/RecruiterDashboardPage";
import { CreateJobPage } from "../features/jobs/pages/CreateJobPage";
import { EditJobPage } from "../features/jobs/pages/EditJobPage";
import { JobBoardPage } from "../features/jobs/pages/JobBoardPage";
import { JobDetailsPage } from "../features/jobs/pages/JobDetailsPage";
import { RecruiterJobsPage } from "../features/jobs/pages/RecruiterJobsPage";
import { LandingPage } from "../features/landing/pages/LandingPage";
import { CandidateProfilePage } from "../features/profile/pages/CandidateProfilePage";
import { ResumesPage } from "../features/resumes/pages/ResumesPage";
import { NotFoundPage } from "../pages/NotFoundPage";
import {
	JOB_APPLICANTS_ROUTE,
	JOB_DETAILS_ROUTE,
	JOB_EDIT_ROUTE,
	PATHS,
} from "./paths";

export const routes: RouteObject[] = [
	{
		// Visitors see these; signed-in users go straight to their portal.
		element: <GuestOnlyRoute />,
		children: [
			{ path: PATHS.home, element: <LandingPage /> },
			{ path: PATHS.login, element: <LoginPage /> },
			{ path: PATHS.register, element: <RegisterPage /> },
		],
	},
	{
		element: <ProtectedRoute allowedRoles={["recruiter"]} />,
		children: [
			{
				path: PATHS.recruiterHome,
				element: <AppShell />,
				children: [
					{ index: true, element: <RecruiterDashboardPage /> },
					{ path: PATHS.recruiterJobs, element: <RecruiterJobsPage /> },
					{ path: PATHS.newJob, element: <CreateJobPage /> },
					{ path: JOB_EDIT_ROUTE, element: <EditJobPage /> },
					{ path: JOB_APPLICANTS_ROUTE, element: <ApplicantsPage /> },
					{ path: PATHS.recruiterSettings, element: <AccountSettingsPage /> },
				],
			},
		],
	},
	{
		element: <ProtectedRoute allowedRoles={["candidate"]} />,
		children: [
			{
				path: PATHS.candidateHome,
				element: <AppShell />,
				children: [
					{ index: true, element: <CandidateDashboardPage /> },
					{ path: PATHS.jobBoard, element: <JobBoardPage /> },
					{ path: JOB_DETAILS_ROUTE, element: <JobDetailsPage /> },
					{ path: PATHS.myApplications, element: <MyApplicationsPage /> },
					{ path: PATHS.resumes, element: <ResumesPage /> },
					{ path: PATHS.candidateProfile, element: <CandidateProfilePage /> },
					{ path: PATHS.candidateSettings, element: <AccountSettingsPage /> },
				],
			},
		],
	},
	{ path: "*", element: <NotFoundPage /> },
];
