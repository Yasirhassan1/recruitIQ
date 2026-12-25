/** The API's pagination envelope (app/schemas/common.py). */
export type Page<T> = {
	items: T[];
	total: number;
	page: number;
	page_size: number;
};
