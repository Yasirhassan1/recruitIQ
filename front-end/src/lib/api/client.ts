import axios, { isAxiosError } from "axios";
import { env } from "../../config/env";
import { tokenStorage } from "../tokenStorage";

const REQUEST_TIMEOUT_MS = 15_000;

export const apiClient = axios.create({
	baseURL: env.apiBaseUrl,
	timeout: REQUEST_TIMEOUT_MS,
	// Native fetch in every environment, so tests exercise the same transport
	// as the browser. Requests that need upload progress can opt into "xhr".
	adapter: "fetch",
});

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/**
 * Registers the callback run when an authenticated request is rejected with
 * 401 (expired or revoked token). Returns an unsubscribe function.
 */
export function setUnauthorizedHandler(
	handler: UnauthorizedHandler,
): () => void {
	unauthorizedHandler = handler;
	return () => {
		if (unauthorizedHandler === handler) {
			unauthorizedHandler = null;
		}
	};
}

apiClient.interceptors.request.use((config) => {
	const token = tokenStorage.get();
	if (token) {
		config.headers.set("Authorization", `Bearer ${token}`);
	}
	return config;
});

apiClient.interceptors.response.use(
	(response) => response,
	(error: unknown) => {
		// A 401 on a request that carried no token (e.g. a failed login) is a
		// normal error, not a dead session.
		const sentToken = isAxiosError(error)
			? Boolean(error.config?.headers.get("Authorization"))
			: false;
		if (sentToken && isAxiosError(error) && error.response?.status === 401) {
			unauthorizedHandler?.();
		}
		return Promise.reject(error);
	},
);
