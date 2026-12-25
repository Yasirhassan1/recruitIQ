import { isAxiosError } from "axios";

/** Shape of every error body the RecruitIQ API returns. */
type ApiErrorBody = {
	error: {
		code: string;
		message: string;
		details?: { field: string; message: string }[];
	};
};

export const NETWORK_ERROR_MESSAGE =
	"Unable to reach the server. Check your connection and try again.";
export const GENERIC_ERROR_MESSAGE = "Something went wrong. Please try again.";

const BODY_FIELD_PREFIX = "body.";

function isApiErrorBody(value: unknown): value is ApiErrorBody {
	if (typeof value !== "object" || value === null || !("error" in value)) {
		return false;
	}
	const { error } = value;
	return (
		typeof error === "object" &&
		error !== null &&
		"message" in error &&
		typeof error.message === "string"
	);
}

function getErrorBody(error: unknown): ApiErrorBody | null {
	if (!isAxiosError(error)) {
		return null;
	}
	const data: unknown = error.response?.data;
	return isApiErrorBody(data) ? data : null;
}

export function getApiErrorStatus(error: unknown): number | undefined {
	return isAxiosError(error) ? error.response?.status : undefined;
}

/** The API's machine-readable error code, e.g. "resume_not_found". */
export function getApiErrorCode(error: unknown): string | undefined {
	const body = getErrorBody(error);
	return body && "code" in body.error ? body.error.code : undefined;
}

/** A message that is safe and useful to show the user. */
export function getApiErrorMessage(
	error: unknown,
	fallback: string = GENERIC_ERROR_MESSAGE,
): string {
	if (isAxiosError(error) && !error.response) {
		return NETWORK_ERROR_MESSAGE;
	}
	return getErrorBody(error)?.error.message ?? fallback;
}

/**
 * Field-level validation messages keyed by request-body field name,
 * e.g. `{ email: "value is not a valid email address" }`.
 */
export function getApiFieldErrors(error: unknown): Record<string, string> {
	const details = getErrorBody(error)?.error.details ?? [];
	const fieldErrors: Record<string, string> = {};
	for (const { field, message } of details) {
		if (field.startsWith(BODY_FIELD_PREFIX)) {
			fieldErrors[field.slice(BODY_FIELD_PREFIX.length)] ??= message;
		}
	}
	return fieldErrors;
}
