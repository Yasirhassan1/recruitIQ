import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { candidateProfileApi } from "../api/candidateProfileApi";

export const candidateProfileKeys = {
	mine: ["candidateProfile", "mine"] as const,
};

export function useCandidateProfile() {
	return useQuery({
		queryKey: candidateProfileKeys.mine,
		queryFn: candidateProfileApi.get,
	});
}

export function useSaveCandidateProfile() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: candidateProfileApi.replace,
		onSuccess: (profile) =>
			queryClient.setQueryData(candidateProfileKeys.mine, profile),
	});
}
