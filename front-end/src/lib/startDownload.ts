/**
 * Starts a browser download of a link whose response is an attachment, as if
 * the user clicked the link. The page stays where it is. Download managers
 * that take over browser downloads handle it like any other file.
 */
export function startDownload(url: string): void {
	const link = document.createElement("a");
	link.href = url;
	link.rel = "noopener noreferrer";
	document.body.append(link);
	link.click();
	link.remove();
}
