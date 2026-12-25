import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { getApiFieldErrors } from "../api/apiError";

/**
 * Puts server-side validation messages on the form fields they belong to.
 * `fieldMap` translates API field names (snake_case) to form field names.
 * Returns true if at least one message was applied.
 */
export function applyApiFieldErrors<TValues extends FieldValues>(
	error: unknown,
	setError: UseFormSetError<TValues>,
	fieldMap: Partial<Record<string, Path<TValues>>>,
): boolean {
	let applied = false;
	for (const [apiField, message] of Object.entries(getApiFieldErrors(error))) {
		const formField = fieldMap[apiField];
		if (formField) {
			setError(formField, { message });
			applied = true;
		}
	}
	return applied;
}
