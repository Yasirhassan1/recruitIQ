import { HttpResponse, http } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiUrl, server } from "../../test/server";
import { tokenStorage } from "../tokenStorage";
import { apiClient, setUnauthorizedHandler } from "./client";

const PING_URL = apiUrl("/ping");

function captureAuthorizationHeader() {
	const seen: (string | null)[] = [];
	server.use(
		http.get(PING_URL, ({ request }) => {
			seen.push(request.headers.get("Authorization"));
			return HttpResponse.json({ ok: true });
		}),
	);
	return seen;
}

describe("apiClient", () => {
	let unsubscribe: (() => void) | undefined;

	afterEach(() => {
		unsubscribe?.();
	});

	it("sends the stored token as a bearer header", async () => {
		const seen = captureAuthorizationHeader();
		tokenStorage.set("abc");

		await apiClient.get("/ping");

		expect(seen).toEqual(["Bearer abc"]);
	});

	it("sends no Authorization header when signed out", async () => {
		const seen = captureAuthorizationHeader();

		await apiClient.get("/ping");

		expect(seen).toEqual([null]);
	});

	it("notifies the unauthorized handler when an authenticated request gets 401", async () => {
		server.use(
			http.get(PING_URL, () => new HttpResponse(null, { status: 401 })),
		);
		tokenStorage.set("expired");
		const handler = vi.fn();
		unsubscribe = setUnauthorizedHandler(handler);

		await expect(apiClient.get("/ping")).rejects.toThrow();

		expect(handler).toHaveBeenCalledOnce();
	});

	it("does not notify on 401 for a request without a token (e.g. failed login)", async () => {
		server.use(
			http.get(PING_URL, () => new HttpResponse(null, { status: 401 })),
		);
		const handler = vi.fn();
		unsubscribe = setUnauthorizedHandler(handler);

		await expect(apiClient.get("/ping")).rejects.toThrow();

		expect(handler).not.toHaveBeenCalled();
	});

	it("does not notify on other error statuses", async () => {
		server.use(
			http.get(PING_URL, () => new HttpResponse(null, { status: 403 })),
		);
		tokenStorage.set("abc");
		const handler = vi.fn();
		unsubscribe = setUnauthorizedHandler(handler);

		await expect(apiClient.get("/ping")).rejects.toThrow();

		expect(handler).not.toHaveBeenCalled();
	});

	it("stops notifying after unsubscribe, without removing a newer handler", async () => {
		server.use(
			http.get(PING_URL, () => new HttpResponse(null, { status: 401 })),
		);
		tokenStorage.set("expired");
		const first = vi.fn();
		const second = vi.fn();
		const unsubscribeFirst = setUnauthorizedHandler(first);
		unsubscribe = setUnauthorizedHandler(second);

		unsubscribeFirst();
		await expect(apiClient.get("/ping")).rejects.toThrow();

		expect(first).not.toHaveBeenCalled();
		expect(second).toHaveBeenCalledOnce();
	});
});
