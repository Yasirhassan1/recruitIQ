const ACCESS_TOKEN_KEY = "recruitiq.accessToken";

/**
 * Persists the access token across reloads. Storage can throw (e.g. disabled
 * in private browsing), in which case the session simply isn't remembered.
 */
export const tokenStorage = {
	get(): string | null {
		try {
			return window.localStorage.getItem(ACCESS_TOKEN_KEY);
		} catch {
			return null;
		}
	},
	set(token: string): void {
		try {
			window.localStorage.setItem(ACCESS_TOKEN_KEY, token);
		} catch {
			// Storage unavailable: the session lasts until the tab is closed.
		}
	},
	clear(): void {
		try {
			window.localStorage.removeItem(ACCESS_TOKEN_KEY);
		} catch {
			// Nothing stored, nothing to clear.
		}
	},
};
