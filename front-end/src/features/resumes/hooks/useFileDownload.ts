import { useMutation } from "@tanstack/react-query";
import { useNotify } from "../../../components/feedback/NotificationContext";
import { getApiErrorMessage } from "../../../lib/api/apiError";
import { startDownload } from "../../../lib/startDownload";

type Download = {
	/** Identifies what is downloading, e.g. a resume id, to show its progress. */
	key: string;
	/** Asks the API (with the user's token) for a short-lived link to the file. */
	fetchUrl: () => Promise<string>;
};

/**
 * Downloads a protected file. The API checks access and hands out a
 * short-lived link; the browser then downloads it like any other file.
 */
export function useFileDownload() {
	const notify = useNotify();
	const mutation = useMutation({
		mutationFn: async ({ fetchUrl }: Download) => {
			startDownload(await fetchUrl());
		},
		onError: (error) =>
			notify(getApiErrorMessage(error, "The download failed."), "error"),
	});
	return {
		download: (download: Download) => mutation.mutate(download),
		pendingKey: mutation.isPending ? (mutation.variables?.key ?? null) : null,
	};
}
