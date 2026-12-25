import type { JobStatus } from "./types";

/** Mirrors the API's allowed transitions (app/services/job_service.py). */
export function canPublish(status: JobStatus): boolean {
	return status === "draft" || status === "closed";
}

export function canClose(status: JobStatus): boolean {
	return status === "published";
}

/** Publishing a closed job reopens it; the label says which. */
export function publishLabel(status: JobStatus): string {
	return status === "closed" ? "Reopen" : "Publish";
}
