import type { EducationLevel, ScorePart } from "./types";

export const EDUCATION_LEVEL_LABELS: Record<EducationLevel, string> = {
	high_school: "High school",
	associate: "Associate degree",
	bachelor: "Bachelor's degree",
	master: "Master's degree",
	doctorate: "Doctorate",
};

/** Shown with a job; `null` means the recruiter set no requirement. */
export function requiredEducationLabel(
	level: EducationLevel | null,
): string | null {
	if (level === null) return null;
	if (level === "doctorate") return EDUCATION_LEVEL_LABELS.doctorate;
	return `${EDUCATION_LEVEL_LABELS[level]} or higher`;
}

export const SCORE_PART_LABELS: Record<ScorePart, string> = {
	skills: "Skills",
	experience: "Experience",
	education: "Education",
	semantic: "Profile relevance",
};

export const SCORE_PART_DESCRIPTIONS: Record<ScorePart, string> = {
	skills: "Required skills found in the resume",
	experience: "Years of experience against the job's minimum",
	education: "Highest degree against the job's requirement",
	semantic: "How closely the resume's content matches the job description",
};

/** Bands for colouring a 0-100 score. */
export const STRONG_MATCH_MIN = 75;
export const FAIR_MATCH_MIN = 50;

export type MatchTone = "success" | "warning" | "error";

export function matchTone(score: number): MatchTone {
	if (score >= STRONG_MATCH_MIN) return "success";
	if (score >= FAIR_MATCH_MIN) return "warning";
	return "error";
}

export function yearsLabel(years: number): string {
	const rounded = Math.round(years * 10) / 10;
	return `${rounded} ${rounded === 1 ? "year" : "years"}`;
}

/** "2020-01" as "Jan 2020"; null (a current job) as "Present". */
export function yearMonthLabel(value: string | null): string {
	if (value === null) return "Present";
	const [year, month] = value.split("-").map(Number);
	return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-US", {
		month: "short",
		year: "numeric",
		timeZone: "UTC",
	});
}
