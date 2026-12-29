import { useSearchParams } from "react-router";
import {
	readOneOf,
	readPositiveInt,
	writeParam,
} from "../../../lib/searchParams";
import {
	APPLICATION_STATUSES,
	type ApplicationStatus,
} from "../../applications/types";
import {
	APPLICANT_SORTS,
	APPLICANT_VIEWS,
	type ApplicantListParams,
	type ApplicantSort,
	type ApplicantView,
} from "../types";

export const APPLICANT_PAGE_SIZE_OPTIONS = [10, 20, 50] as const;
const DEFAULT_PAGE_SIZE = 20;
const DEFAULT_SORT: ApplicantSort = "-applied_at";
const DEFAULT_VIEW: ApplicantView = "list";

type Updates = Partial<{
	status: ApplicationStatus | undefined;
	search: string;
	sort: ApplicantSort;
	page: number;
	pageSize: number;
	view: ApplicantView;
}>;

/**
 * Applicant list state lives in the URL (?view=&stage=&q=&sort=&page=&size=) so a
 * filtered view can be reloaded and shared. Invalid values fall back to defaults.
 */
export function useApplicantListParams() {
	const [searchParams, setSearchParams] = useSearchParams();

	const pageSize = readPositiveInt(searchParams.get("size"));
	const params: ApplicantListParams = {
		status: readOneOf(APPLICATION_STATUSES, searchParams.get("stage")),
		search: searchParams.get("q") ?? "",
		sort: readOneOf(APPLICANT_SORTS, searchParams.get("sort")) ?? DEFAULT_SORT,
		page: readPositiveInt(searchParams.get("page")) ?? 1,
		pageSize:
			APPLICANT_PAGE_SIZE_OPTIONS.find((size) => size === pageSize) ??
			DEFAULT_PAGE_SIZE,
	};

	const view =
		readOneOf(APPLICANT_VIEWS, searchParams.get("view")) ?? DEFAULT_VIEW;

	const update = (updates: Updates) => {
		setSearchParams(
			(current) => {
				const next = new URLSearchParams(current);
				if ("view" in updates) {
					writeParam(next, "view", updates.view, DEFAULT_VIEW);
				}
				if ("status" in updates) writeParam(next, "stage", updates.status);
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

	return { params, view, update };
}
