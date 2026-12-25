import { AxiosError, AxiosHeaders } from "axios";
import { describe, expect, it } from "vitest";
import { createQueryClient, shouldRetry } from "./queryClient";

function httpError(status: number): AxiosError {
	const config = { headers: new AxiosHeaders() };
	return new AxiosError("failed", "ERR", config, null, {
		status,
		statusText: "",
		data: null,
		headers: {},
		config,
	});
}

describe("shouldRetry", () => {
	it.each([400, 401, 403, 404, 409, 422])("never retries %i", (status) => {
		expect(shouldRetry(0, httpError(status))).toBe(false);
	});

	it("retries server errors up to the limit", () => {
		expect(shouldRetry(0, httpError(503))).toBe(true);
		expect(shouldRetry(1, httpError(503))).toBe(true);
		expect(shouldRetry(2, httpError(503))).toBe(false);
	});

	it("retries network errors up to the limit", () => {
		const networkError = new AxiosError("Network Error", "ERR_NETWORK");

		expect(shouldRetry(0, networkError)).toBe(true);
		expect(shouldRetry(2, networkError)).toBe(false);
	});
});

describe("createQueryClient", () => {
	it("never retries mutations", () => {
		expect(createQueryClient().getDefaultOptions().mutations?.retry).toBe(
			false,
		);
	});
});
