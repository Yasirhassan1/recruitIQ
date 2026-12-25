const KILOBYTE = 1024;
const MEGABYTE = 1024 * KILOBYTE;

/** e.g. "820 B", "48 KB", "1.4 MB". */
export function formatFileSize(bytes: number): string {
	if (bytes < KILOBYTE) return `${bytes} B`;
	if (bytes < MEGABYTE) return `${Math.round(bytes / KILOBYTE)} KB`;
	return `${(bytes / MEGABYTE).toFixed(1)} MB`;
}
