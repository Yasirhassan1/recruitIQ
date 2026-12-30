import { useQuery } from "@tanstack/react-query";
import { SCREENING_POLL_INTERVAL_MS } from "../../screening/polling";
import { dashboardApi } from "../api/dashboardApi";
import type { RecruiterDashboard } from "../types";

export const dashboardKeys = {
	all: ["dashboard"] as const,
	recruiter: () => [...dashboardKeys.all, "recruiter"] as const,
	candidate: () => [...dashboardKeys.all, "candidate"] as const,
};

function isScreening(dashboard: RecruiterDashboard | undefined): boolean {
	return (
		dashboard?.recentApplicants.some(
			(applicant) => applicant.screening === "in_progress",
		) ?? false
	);
}

/**
 * The recruiter's summary. Refetched on every visit, since stages change on
 * other pages, and polled while a listed applicant is still being screened.
 */
export function useRecruiterDashboard() {
	return useQuery({
		queryKey: dashboardKeys.recruiter(),
		queryFn: dashboardApi.getRecruiterDashboard,
		refetchOnMount: "always",
		refetchInterval: (query) =>
			isScreening(query.state.data) ? SCREENING_POLL_INTERVAL_MS : false,
	});
}

export function useCandidateDashboard() {
	return useQuery({
		queryKey: dashboardKeys.candidate(),
		queryFn: dashboardApi.getCandidateDashboard,
		refetchOnMount: "always",
	});
}
