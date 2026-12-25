import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { applicationsApi } from "../api/applicationsApi";
import type { MyApplicationsParams } from "../types";

export const applicationKeys = {
	all: ["applications"] as const,
	lists: () => [...applicationKeys.all, "list"] as const,
	list: (params: MyApplicationsParams) =>
		[...applicationKeys.lists(), params] as const,
	forJob: (jobId: string) => [...applicationKeys.all, "forJob", jobId] as const,
};

export function useMyApplications(params: MyApplicationsParams) {
	return useQuery({
		queryKey: applicationKeys.list(params),
		queryFn: () => applicationsApi.listMine(params),
		placeholderData: keepPreviousData,
	});
}

/** The candidate's application to this job, or null if they have not applied. */
export function useApplicationForJob(jobId: string) {
	return useQuery({
		queryKey: applicationKeys.forJob(jobId),
		queryFn: async () => {
			const result = await applicationsApi.listMine({
				jobId,
				page: 1,
				pageSize: 1,
			});
			return result.items[0] ?? null;
		},
	});
}

export function useApplyToJob() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ jobId, resumeId }: { jobId: string; resumeId: string }) =>
			applicationsApi.apply(jobId, resumeId),
		onSuccess: (application) => {
			queryClient.setQueryData(
				applicationKeys.forJob(application.job.id),
				application,
			);
			return queryClient.invalidateQueries({
				queryKey: applicationKeys.lists(),
			});
		},
	});
}
