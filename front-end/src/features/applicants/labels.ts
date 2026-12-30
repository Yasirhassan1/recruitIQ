import type { ChipProps } from "@mui/material/Chip";
import type { ApplicationStatus } from "../applications/types";
import type { ApplicantSort, ManualStage } from "./types";

/** ATS stage names as recruiters see them. */
export const RECRUITER_STAGE_LABELS: Record<
	ApplicationStatus,
	{ label: string; color: ChipProps["color"] }
> = {
	new: { label: "New", color: "default" },
	ai_screened: { label: "AI Screened", color: "info" },
	shortlisted: { label: "Shortlisted", color: "primary" },
	rejected: { label: "Rejected", color: "error" },
	hired: { label: "Hired", color: "success" },
};

/** Menu wording for moving an applicant to a stage. */
export const STAGE_ACTION_LABELS: Record<ManualStage, string> = {
	shortlisted: "Shortlist",
	rejected: "Reject",
	hired: "Mark as hired",
};

export const APPLICANT_SORT_LABELS: Record<ApplicantSort, string> = {
	"-applied_at": "Newest first",
	applied_at: "Oldest first",
	name: "Name (A–Z)",
	"-match_score": "Best match",
};
