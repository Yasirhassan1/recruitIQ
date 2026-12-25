/** A short-lived link to a private file, as the API sends it. */
export type DownloadLinkDto = {
	url: string;
	expires_in: number;
};
