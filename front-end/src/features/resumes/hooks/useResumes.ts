import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { resumesApi } from "../api/resumesApi";

export const resumeKeys = {
	all: ["resumes"] as const,
	mine: () => [...resumeKeys.all, "mine"] as const,
};

export function useMyResumes() {
	return useQuery({
		queryKey: resumeKeys.mine(),
		queryFn: resumesApi.listMine,
	});
}

function useRefreshResumes() {
	const queryClient = useQueryClient();
	return () => queryClient.invalidateQueries({ queryKey: resumeKeys.mine() });
}

export function useUploadResume() {
	const refresh = useRefreshResumes();
	return useMutation({
		mutationFn: (file: File) => resumesApi.upload(file),
		onSuccess: refresh,
	});
}

export function useDeleteResume() {
	const refresh = useRefreshResumes();
	return useMutation({
		mutationFn: (resumeId: string) => resumesApi.remove(resumeId),
		// A refused delete can mean the list is stale; refresh either way.
		onSettled: refresh,
	});
}
