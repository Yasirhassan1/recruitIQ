const dateFormatter = new Intl.DateTimeFormat(undefined, {
	day: "numeric",
	month: "short",
	year: "numeric",
});

/** e.g. "24 Dec 2026" (order follows the user's locale). */
export function formatDate(isoDate: string): string {
	return dateFormatter.format(new Date(isoDate));
}
