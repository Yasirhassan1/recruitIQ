import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { recruiterJobsApi } from "../api/recruiterJobsApi";
import type { Job, JobInput, JobListParams } from "../types";

export const recruiterJobKeys = {
	all: ["recruiterJobs"] as const,
	lists: () => [...recruiterJobKeys.all, "list"] as const,
	list: (params: JobListParams) =>
		[...recruiterJobKeys.lists(), params] as const,
	detail: (jobId: string) =>
		[...recruiterJobKeys.all, "detail", jobId] as const,
};

export function useRecruiterJobs(params: JobListParams) {
	return useQuery({
		queryKey: recruiterJobKeys.list(params),
		queryFn: () => recruiterJobsApi.list(params),
		// Keep showing the current page while the next one loads.
		placeholderData: keepPreviousData,
	});
}

export function useRecruiterJob(jobId: string) {
	return useQuery({
		queryKey: recruiterJobKeys.detail(jobId),
		queryFn: () => recruiterJobsApi.get(jobId),
	});
}

/** After any change: store the fresh job and refetch every list containing it. */
function useJobSaved() {
	const queryClient = useQueryClient();
	return (job: Job) => {
		queryClient.setQueryData(recruiterJobKeys.detail(job.id), job);
		return queryClient.invalidateQueries({
			queryKey: recruiterJobKeys.lists(),
		});
	};
}

export function useCreateJob() {
	const onSaved = useJobSaved();
	return useMutation({
		mutationFn: (input: JobInput) => recruiterJobsApi.create(input),
		onSuccess: onSaved,
	});
}

export function useReplaceJob(jobId: string) {
	const onSaved = useJobSaved();
	return useMutation({
		mutationFn: (input: JobInput) => recruiterJobsApi.replace(jobId, input),
		onSuccess: onSaved,
	});
}

export function usePublishJob() {
	const onSaved = useJobSaved();
	return useMutation({
		mutationFn: (jobId: string) => recruiterJobsApi.publish(jobId),
		onSuccess: onSaved,
	});
}

export function useCloseJob() {
	const onSaved = useJobSaved();
	return useMutation({
		mutationFn: (jobId: string) => recruiterJobsApi.close(jobId),
		onSuccess: onSaved,
	});
}
