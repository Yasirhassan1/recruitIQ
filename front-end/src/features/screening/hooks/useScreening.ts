import { useQuery } from "@tanstack/react-query";
import { screeningApi } from "../api/screeningApi";
import { SCREENING_POLL_INTERVAL_MS } from "../polling";
import type { ScreeningState } from "../types";

export const screeningKeys = {
	all: ["screening"] as const,
	applicant: (applicantId: string) =>
		[...screeningKeys.all, "applicant", applicantId] as const,
	resumeProfile: (resumeId: string) =>
		[...screeningKeys.all, "resume", resumeId] as const,
};

function pollWhileRunning(data: { state: ScreeningState } | undefined) {
	return data?.state === "in_progress" ? SCREENING_POLL_INTERVAL_MS : false;
}

/** An applicant's score, its explanation and parsed resume; null to load nothing. */
export function useApplicantScreening(applicantId: string | null) {
	return useQuery({
		queryKey: screeningKeys.applicant(applicantId ?? ""),
		queryFn: () => screeningApi.getApplicantScreening(applicantId ?? ""),
		enabled: applicantId !== null,
		refetchInterval: (query) => pollWhileRunning(query.state.data),
	});
}

/** What was extracted from one of the candidate's resumes; null to load nothing. */
export function useResumeProfile(resumeId: string | null) {
	return useQuery({
		queryKey: screeningKeys.resumeProfile(resumeId ?? ""),
		queryFn: () => screeningApi.getResumeProfile(resumeId ?? ""),
		enabled: resumeId !== null,
		refetchInterval: (query) => pollWhileRunning(query.state.data),
	});
}
