import {
	type InfiniteData,
	keepPreviousData,
	type QueryClient,
	type QueryKey,
	useInfiniteQuery,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import type { ApplicationStatus } from "../../applications/types";
import { applicantsApi } from "../api/applicantsApi";
import type {
	ApplicantList,
	ApplicantListParams,
	ApplicantSort,
	ManualStage,
	StageCounts,
} from "../types";

/** Cards each board column loads at a time. */
export const BOARD_PAGE_SIZE = 20;

export const applicantKeys = {
	all: ["applicants"] as const,
	job: (jobId: string) => [...applicantKeys.all, jobId] as const,
	list: (jobId: string, params: ApplicantListParams) =>
		[...applicantKeys.job(jobId), "list", params] as const,
	counts: (jobId: string, search: string) =>
		[...applicantKeys.job(jobId), "counts", search] as const,
	board: (jobId: string) => [...applicantKeys.job(jobId), "board"] as const,
	boardColumn: (
		jobId: string,
		stage: ApplicationStatus,
		search: string,
		sort: ApplicantSort,
	) => [...applicantKeys.board(jobId), stage, search, sort] as const,
};

export function useApplicants(
	jobId: string,
	params: ApplicantListParams,
	{ enabled = true }: { enabled?: boolean } = {},
) {
	return useQuery({
		queryKey: applicantKeys.list(jobId, params),
		queryFn: () => applicantsApi.list(jobId, params),
		placeholderData: keepPreviousData,
		enabled,
	});
}

export function useStageCounts(jobId: string, search: string) {
	return useQuery({
		queryKey: applicantKeys.counts(jobId, search),
		queryFn: () => applicantsApi.stageCounts(jobId, search),
		placeholderData: keepPreviousData,
	});
}

type BoardColumnFilters = { search: string; sort: ApplicantSort };

/** One stage of the board, loaded a page at a time. */
export function useBoardColumn(
	jobId: string,
	stage: ApplicationStatus,
	{ search, sort }: BoardColumnFilters,
) {
	return useInfiniteQuery({
		queryKey: applicantKeys.boardColumn(jobId, stage, search, sort),
		queryFn: ({ pageParam }) =>
			applicantsApi.list(jobId, {
				status: stage,
				search,
				sort,
				page: pageParam,
				pageSize: BOARD_PAGE_SIZE,
			}),
		initialPageParam: 1,
		getNextPageParam: (last: ApplicantList) =>
			last.page * last.pageSize < last.total ? last.page + 1 : undefined,
		placeholderData: keepPreviousData,
	});
}

type MoveVariables = { applicantId: string; status: ManualStage };
type BoardData = InfiniteData<ApplicantList, number>;
type Snapshot = [QueryKey, unknown][];

/**
 * Moves a card between board columns in the cache, so a drop shows at once.
 * Columns not loaded yet are left alone; the refresh after saving fills them.
 * Only the board and the stage counts are touched; the list view waits for
 * the server, as before.
 */
function moveOnBoard(
	queryClient: QueryClient,
	jobId: string,
	{ applicantId, status }: MoveVariables,
): void {
	const columns = queryClient.getQueriesData<BoardData>({
		queryKey: applicantKeys.board(jobId),
	});
	const moving = columns
		.flatMap(([, data]) => data?.pages ?? [])
		.flatMap((page) => page.items)
		.find((applicant) => applicant.id === applicantId);
	if (!moving) return;
	const from = moving.status;
	// Its next moves depend on the server's rules; none are offered until it answers.
	const moved = { ...moving, status, nextStatuses: [] };

	for (const [key, data] of columns) {
		if (!data) continue;
		const stage = key[3];
		const pages = data.pages.map((page, index) => {
			if (stage === from) {
				const items = page.items.filter((item) => item.id !== applicantId);
				return { ...page, items, total: page.total - 1 };
			}
			if (stage === status) {
				const items = index === 0 ? [moved, ...page.items] : page.items;
				return { ...page, items, total: page.total + 1 };
			}
			return page;
		});
		queryClient.setQueryData<BoardData>(key, { ...data, pages });
	}
	queryClient.setQueriesData<StageCounts>(
		{ queryKey: [...applicantKeys.job(jobId), "counts"] },
		(counts) =>
			counts && {
				...counts,
				[from]: counts[from] - 1,
				[status]: counts[status] + 1,
			},
	);
}

export function useMoveApplicant(jobId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ applicantId, status }: MoveVariables) =>
			applicantsApi.move(applicantId, status),
		onMutate: async (variables): Promise<Snapshot> => {
			// A refetch landing now would overwrite the move with stale data.
			await queryClient.cancelQueries({ queryKey: applicantKeys.board(jobId) });
			const snapshot: Snapshot = queryClient.getQueriesData({
				queryKey: applicantKeys.job(jobId),
			});
			moveOnBoard(queryClient, jobId, variables);
			return snapshot;
		},
		onError: (_error, _variables, snapshot) => {
			for (const [key, data] of snapshot ?? []) {
				queryClient.setQueryData(key, data);
			}
		},
		// Refresh on failure too: a conflict means someone else moved them first.
		onSettled: () =>
			queryClient.invalidateQueries({ queryKey: applicantKeys.job(jobId) }),
	});
}
