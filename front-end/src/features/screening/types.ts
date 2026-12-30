import type { CandidateProfile } from "../profile/types";

/** Must match app/models/education.py EducationLevel, lowest first. */
export const EDUCATION_LEVELS = [
	"high_school",
	"associate",
	"bachelor",
	"master",
	"doctorate",
] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];

/** Must match app/schemas/screening.py ScreeningState. */
export type ScreeningState =
	| "complete"
	| "in_progress"
	/** Gave up after its retries; nothing more happens on its own. */
	| "failed"
	/** Nothing to screen: no resume was sent. */
	| "unavailable";

export type ExtractedExperience = {
	title: string | null;
	organization: string | null;
	/** "YYYY-MM" */
	start: string;
	/** "YYYY-MM"; null while current. */
	end: string | null;
};

export type ExtractedEducation = {
	level: EducationLevel;
	field: string | null;
	institution: string | null;
};

export type ResumeProfile = {
	skills: string[];
	experiences: ExtractedExperience[];
	education: ExtractedEducation[];
	highestEducation: EducationLevel | null;
	totalExperienceYears: number;
	parsedAt: string;
};

export type ResumeProfileStatus = {
	state: ScreeningState;
	profile: ResumeProfile | null;
};

export const SCORE_PARTS = [
	"skills",
	"experience",
	"education",
	"semantic",
] as const;
export type ScorePart = (typeof SCORE_PARTS)[number];

export type ScoreExplanation = {
	matchedSkills: string[];
	missingSkills: string[];
	candidateYears: number | null;
	requiredYears: number | null;
	candidateEducation: EducationLevel | null;
	requiredEducation: EducationLevel | null;
};

export type ApplicationScore = {
	overall: number;
	/** 0-100 each; null when the job sets no such requirement. */
	parts: Record<ScorePart, number | null>;
	/** Each part's share of the overall score; null for parts left out. */
	weights: Record<ScorePart, number | null>;
	explanation: ScoreExplanation;
	scoredAt: string;
};

export type ApplicantScreening = {
	state: ScreeningState;
	score: ApplicationScore | null;
	profile: ResumeProfile | null;
	/** What the candidate wrote about themselves; fields may be null. */
	candidateProfile: CandidateProfile;
};
