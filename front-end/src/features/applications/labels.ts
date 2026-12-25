import type { ChipProps } from "@mui/material/Chip";
import type { ApplicationStatus } from "./types";

type StageCopy = {
	label: string;
	description: string;
	color: ChipProps["color"];
};

/**
 * How each ATS stage is shown to the candidate. Internal steps (AI screening)
 * read as "In review"; the recruiter's view uses the stage names as they are.
 */
export const CANDIDATE_STAGE_COPY: Record<ApplicationStatus, StageCopy> = {
	new: {
		label: "Submitted",
		description: "Your application has been received.",
		color: "default",
	},
	ai_screened: {
		label: "In review",
		description: "The recruiter is reviewing your application.",
		color: "info",
	},
	shortlisted: {
		label: "Shortlisted",
		description: "You are on the shortlist. The recruiter may contact you.",
		color: "primary",
	},
	rejected: {
		label: "Not selected",
		description: "The recruiter has decided not to move forward this time.",
		color: "default",
	},
	hired: {
		label: "Hired",
		description: "Congratulations. You have been selected for this role.",
		color: "success",
	},
};
