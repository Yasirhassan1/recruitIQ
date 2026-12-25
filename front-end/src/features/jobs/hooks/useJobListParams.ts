import { useSearchParams } from "react-router";
import {
	readOneOf,
	readPositiveInt,
	writeParam,
} from "../../../lib/searchParams";
import {
	JOB_SORTS,
	JOB_STATUSES,
	type JobListParams,
	type JobSort,
	type JobStatus,
} from "../types";

export const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;
const DEFAULT_PAGE_SIZE = 20;
const DEFAULT_SORT: JobSort = "-created_at";

type Updates = Partial<{
	status: JobStatus | undefined;
	search: string;
	sort: JobSort;
	page: number;
	pageSize: number;
}>;

/**
 * List state lives in the URL (?status=&q=&sort=&page=&size=) so it survives
 * reloads and the back button. Invalid values fall back to defaults.
 */
export function useJobListParams() {
	const [searchParams, setSearchParams] = useSearchParams();

	const pageSize = readPositiveInt(searchParams.get("size"));
	const params: JobListParams = {
		status: readOneOf(JOB_STATUSES, searchParams.get("status")),
		search: searchParams.get("q") ?? "",
		sort: readOneOf(JOB_SORTS, searchParams.get("sort")) ?? DEFAULT_SORT,
		page: readPositiveInt(searchParams.get("page")) ?? 1,
		pageSize:
			PAGE_SIZE_OPTIONS.find((size) => size === pageSize) ?? DEFAULT_PAGE_SIZE,
	};

	const update = (updates: Updates) => {
		setSearchParams(
			(current) => {
				const next = new URLSearchParams(current);
				if ("status" in updates) writeParam(next, "status", updates.status);
				if ("search" in updates) writeParam(next, "q", updates.search?.trim());
				if ("sort" in updates) {
					writeParam(next, "sort", updates.sort, DEFAULT_SORT);
				}
				if ("pageSize" in updates) {
					writeParam(next, "size", updates.pageSize, String(DEFAULT_PAGE_SIZE));
				}
				// Changing what is listed starts again from the first page.
				writeParam(next, "page", "page" in updates ? updates.page : 1, "1");
				return next;
			},
			{ replace: true },
		);
	};

	return { params, update };
}
