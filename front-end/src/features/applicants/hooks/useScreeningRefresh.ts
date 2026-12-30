import { type InfiniteData, useQueryClient } from "@tanstack/react-query";
import { useEffect, useSyncExternalStore } from "react";
import { SCREENING_POLL_INTERVAL_MS } from "../../screening/polling";
import type { Applicant, ApplicantList } from "../types";
import { applicantKeys } from "./useApplicants";

/** The applicants in a cached query: a list page, or a board column's pages.
 * Other queries under the job's key, such as the stage counts, hold none. */
function applicantsIn(data: unknown): Applicant[] {
	if (typeof data !== "object" || data === null) return [];
	if ("pages" in data) {
		return (data as InfiniteData<ApplicantList>).pages.flatMap(
			(page) => page.items,
		);
	}
	if ("items" in data) return (data as ApplicantList).items;
	return [];
}

/**
 * While any applicant on screen is still being screened, refreshes the job's
 * applicants, stage counts and board every few seconds, so scores appear and
 * cards move to AI Screened without a reload. Skips a beat while a stage
 * change is saving, so it cannot undo a card the recruiter just moved.
 */
export function useScreeningRefresh(jobId: string): void {
	const queryClient = useQueryClient();
	const isScreening = useSyncExternalStore(
		(onChange) => queryClient.getQueryCache().subscribe(onChange),
		() =>
			queryClient
				.getQueriesData({ queryKey: applicantKeys.job(jobId) })
				.some(([, data]) =>
					applicantsIn(data).some(
						(applicant) => applicant.screening === "in_progress",
					),
				),
	);

	useEffect(() => {
		if (!isScreening) return;
		const timer = window.setInterval(() => {
			if (queryClient.isMutating() > 0) return;
			void queryClient.invalidateQueries({
				queryKey: applicantKeys.job(jobId),
			});
		}, SCREENING_POLL_INTERVAL_MS);
		return () => window.clearInterval(timer);
	}, [isScreening, jobId, queryClient]);
}
