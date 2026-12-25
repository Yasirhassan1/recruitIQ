import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { jobBoardApi } from "../api/jobBoardApi";
import type { JobBoardParams } from "../types";

export const jobBoardKeys = {
	all: ["jobBoard"] as const,
	search: (params: JobBoardParams) =>
		[...jobBoardKeys.all, "search", params] as const,
	detail: (jobId: string) => [...jobBoardKeys.all, "detail", jobId] as const,
};

export function useJobBoardSearch(params: JobBoardParams) {
	return useQuery({
		queryKey: jobBoardKeys.search(params),
		queryFn: () => jobBoardApi.search(params),
		// Keep the current results on screen while the next page or filter loads.
		placeholderData: keepPreviousData,
	});
}

export function usePublishedJob(jobId: string) {
	return useQuery({
		queryKey: jobBoardKeys.detail(jobId),
		queryFn: () => jobBoardApi.get(jobId),
	});
}
