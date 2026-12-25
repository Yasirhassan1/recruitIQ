import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { applicantsApi } from "../api/applicantsApi";
import type { ApplicantListParams, ManualStage } from "../types";

export const applicantKeys = {
	all: ["applicants"] as const,
	job: (jobId: string) => [...applicantKeys.all, jobId] as const,
	list: (jobId: string, params: ApplicantListParams) =>
		[...applicantKeys.job(jobId), "list", params] as const,
	counts: (jobId: string, search: string) =>
		[...applicantKeys.job(jobId), "counts", search] as const,
};

export function useApplicants(jobId: string, params: ApplicantListParams) {
	return useQuery({
		queryKey: applicantKeys.list(jobId, params),
		queryFn: () => applicantsApi.list(jobId, params),
		placeholderData: keepPreviousData,
	});
}

export function useStageCounts(jobId: string, search: string) {
	return useQuery({
		queryKey: applicantKeys.counts(jobId, search),
		queryFn: () => applicantsApi.stageCounts(jobId, search),
		placeholderData: keepPreviousData,
	});
}

type MoveVariables = { applicantId: string; status: ManualStage };

export function useMoveApplicant(jobId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ applicantId, status }: MoveVariables) =>
			applicantsApi.move(applicantId, status),
		// Refresh on failure too: a conflict means someone else moved them first.
		onSettled: () =>
			queryClient.invalidateQueries({ queryKey: applicantKeys.job(jobId) }),
	});
}
