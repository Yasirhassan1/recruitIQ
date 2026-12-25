/** Helpers for reading list state from the URL; invalid values read as undefined. */

export function readOneOf<T extends string>(
	options: readonly T[],
	value: string | null,
): T | undefined {
	return options.find((option) => option === value);
}

export function readPositiveInt(value: string | null): number | undefined {
	const parsed = Number(value);
	return Number.isInteger(parsed) && parsed >= 1 ? parsed : undefined;
}

/** Sets `key`, or removes it when the value is empty or equals its default. */
export function writeParam(
	params: URLSearchParams,
	key: string,
	value: string | number | undefined,
	defaultValue?: string,
): void {
	const text = value === undefined ? "" : String(value);
	if (text === "" || text === defaultValue) params.delete(key);
	else params.set(key, text);
}
