import { QueryClient } from "@tanstack/react-query";
import { getApiErrorStatus } from "../lib/api/apiError";

const MAX_QUERY_RETRIES = 2;
const DEFAULT_STALE_TIME_MS = 30_000;

/** Client errors (4xx) won't succeed on retry; network and 5xx errors might. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
	const status = getApiErrorStatus(error);
	if (status !== undefined && status < 500) {
		return false;
	}
	return failureCount < MAX_QUERY_RETRIES;
}

export function createQueryClient(): QueryClient {
	return new QueryClient({
		defaultOptions: {
			queries: { retry: shouldRetry, staleTime: DEFAULT_STALE_TIME_MS },
			mutations: { retry: false },
		},
	});
}
