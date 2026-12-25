import { useEffect, useRef, useState } from "react";
import { useDebouncedValue } from "./useDebouncedValue";

const SEARCH_DEBOUNCE_MS = 300;

/**
 * A search box that commits what was typed once the user pauses.
 *
 * Only a change of the debounced value is committed. Comparing it with the
 * committed value instead would let a stale value undo a reset (e.g. "Clear
 * filters") while the debounce catches up.
 */
export function useDebouncedSearch(
	committed: string,
	onCommit: (search: string) => void,
) {
	const [input, setInput] = useState(committed);
	const debounced = useDebouncedValue(input, SEARCH_DEBOUNCE_MS);
	const lastCommitted = useRef(debounced);

	useEffect(() => {
		if (debounced === lastCommitted.current) return;
		lastCommitted.current = debounced;
		onCommit(debounced);
	}, [debounced, onCommit]);

	return { input, setInput };
}
