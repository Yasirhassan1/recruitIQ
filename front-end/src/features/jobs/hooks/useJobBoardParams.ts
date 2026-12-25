import { useSearchParams } from "react-router";
import {
	readOneOf,
	readPositiveInt,
	writeParam,
} from "../../../lib/searchParams";
import {
	BOARD_SORTS,
	type BoardSort,
	EMPLOYMENT_TYPES,
	type EmploymentType,
	type JobBoardParams,
	WORKPLACE_TYPES,
	type WorkplaceType,
} from "../types";

export const BOARD_PAGE_SIZE = 10;
const DEFAULT_SORT: BoardSort = "-published_at";

type Updates = Partial<{
	search: string;
	employmentType: EmploymentType | undefined;
	workplaceType: WorkplaceType | undefined;
	sort: BoardSort;
	page: number;
}>;

/**
 * Job board state lives in the URL (?q=&type=&workplace=&sort=&page=) so a
 * search can be bookmarked or shared. Invalid values fall back to defaults.
 */
export function useJobBoardParams() {
	const [searchParams, setSearchParams] = useSearchParams();

	const params: JobBoardParams = {
		search: searchParams.get("q") ?? "",
		employmentType: readOneOf(EMPLOYMENT_TYPES, searchParams.get("type")),
		workplaceType: readOneOf(WORKPLACE_TYPES, searchParams.get("workplace")),
		sort: readOneOf(BOARD_SORTS, searchParams.get("sort")) ?? DEFAULT_SORT,
		page: readPositiveInt(searchParams.get("page")) ?? 1,
		pageSize: BOARD_PAGE_SIZE,
	};

	const update = (updates: Updates) => {
		setSearchParams(
			(current) => {
				const next = new URLSearchParams(current);
				if ("search" in updates) writeParam(next, "q", updates.search?.trim());
				if ("employmentType" in updates) {
					writeParam(next, "type", updates.employmentType);
				}
				if ("workplaceType" in updates) {
					writeParam(next, "workplace", updates.workplaceType);
				}
				if ("sort" in updates) {
					writeParam(next, "sort", updates.sort, DEFAULT_SORT);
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
