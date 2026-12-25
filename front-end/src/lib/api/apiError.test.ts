import { AxiosError, AxiosHeaders, type AxiosResponse } from "axios";
import { describe, expect, it } from "vitest";
import {
	GENERIC_ERROR_MESSAGE,
	getApiErrorCode,
	getApiErrorMessage,
	getApiErrorStatus,
	getApiFieldErrors,
	NETWORK_ERROR_MESSAGE,
} from "./apiError";

function httpError(status: number, data: unknown): AxiosError {
	const config = { headers: new AxiosHeaders() };
	const response: AxiosResponse = {
		status,
		statusText: "",
		data,
		headers: {},
		config,
	};
	return new AxiosError(
		"Request failed",
		"ERR_BAD_REQUEST",
		config,
		null,
		response,
	);
}

const validationError = httpError(422, {
	error: {
		code: "validation_error",
		message: "Request validation failed",
		details: [
			{ field: "body.email", message: "value is not a valid email address" },
			{ field: "body.email", message: "second message is ignored" },
			{ field: "body.full_name", message: "Field required" },
			{ field: "query.page", message: "not a body field" },
		],
	},
});

describe("getApiErrorMessage", () => {
	it("returns the API's message", () => {
		const error = httpError(409, {
			error: {
				code: "conflict",
				message: "An account with this email already exists",
			},
		});

		expect(getApiErrorMessage(error)).toBe(
			"An account with this email already exists",
		);
	});

	it("returns a network message when there is no response", () => {
		const error = new AxiosError("Network Error", "ERR_NETWORK");

		expect(getApiErrorMessage(error)).toBe(NETWORK_ERROR_MESSAGE);
	});

	it("falls back when the body is not in the API error format", () => {
		expect(getApiErrorMessage(httpError(502, "<html>Bad gateway</html>"))).toBe(
			GENERIC_ERROR_MESSAGE,
		);
		expect(
			getApiErrorMessage(httpError(500, { error: "oops" }), "Custom"),
		).toBe("Custom");
	});

	it("falls back for non-HTTP errors", () => {
		expect(getApiErrorMessage(new Error("boom"))).toBe(GENERIC_ERROR_MESSAGE);
		expect(getApiErrorMessage(undefined)).toBe(GENERIC_ERROR_MESSAGE);
	});
});

describe("getApiErrorCode", () => {
	it("returns the API's error code", () => {
		const error = httpError(404, {
			error: { code: "resume_not_found", message: "Resume not found" },
		});
		expect(getApiErrorCode(error)).toBe("resume_not_found");
	});

	it("is undefined for other errors", () => {
		expect(getApiErrorCode(httpError(500, "<html>"))).toBeUndefined();
		expect(getApiErrorCode(new Error("boom"))).toBeUndefined();
	});
});

describe("getApiErrorStatus", () => {
	it("returns the HTTP status, or undefined without a response", () => {
		expect(getApiErrorStatus(httpError(403, {}))).toBe(403);
		expect(getApiErrorStatus(new AxiosError("Network Error"))).toBeUndefined();
		expect(getApiErrorStatus(new Error("boom"))).toBeUndefined();
	});
});

describe("getApiFieldErrors", () => {
	it("maps body fields to their first message", () => {
		expect(getApiFieldErrors(validationError)).toEqual({
			email: "value is not a valid email address",
			full_name: "Field required",
		});
	});

	it("returns an empty object when there are no details", () => {
		expect(
			getApiFieldErrors(httpError(401, { error: { message: "x" } })),
		).toEqual({});
		expect(getApiFieldErrors(new Error("boom"))).toEqual({});
	});
});
