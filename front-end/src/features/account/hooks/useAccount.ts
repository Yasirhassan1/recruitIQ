import { useMutation, useQueryClient } from "@tanstack/react-query";
import { tokenStorage } from "../../../lib/tokenStorage";
import { currentUserQueryKey } from "../../auth/context/AuthProvider";
import { accountApi } from "../api/accountApi";

export function useUpdateName() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: accountApi.updateName,
		// The header, menu and greetings read the signed-in user from here.
		onSuccess: (user) => queryClient.setQueryData(currentUserQueryKey, user),
	});
}

export function useChangePassword() {
	return useMutation({
		mutationFn: accountApi.changePassword,
		// The old token stops working once the password changes.
		onSuccess: ({ access_token: token }) => tokenStorage.set(token),
	});
}
