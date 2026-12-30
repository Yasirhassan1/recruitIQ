import { apiClient } from "../../../lib/api/client";
import {
	type CandidateProfileDto,
	toCandidateProfile,
} from "../../profile/api/candidateProfileApi";
import type {
	ApplicantScreening,
	ApplicationScore,
	EducationLevel,
	ResumeProfile,
	ResumeProfileStatus,
	ScorePart,
	ScreeningState,
} from "../types";

/** As the API sends them (snake_case). */
export type ResumeProfileDto = {
	skills: string[];
	experiences: {
		title: string | null;
		organization: string | null;
		start: string;
		end: string | null;
	}[];
	education: {
		level: EducationLevel;
		field: string | null;
		institution: string | null;
	}[];
	highest_education: EducationLevel | null;
	total_experience_years: number;
	parsed_at: string;
};

type ScoreParts<T> = Record<ScorePart, T>;

export type ApplicationScoreDto = ScoreParts<number | null> & {
	overall: number;
	semantic: number;
	weights: Partial<ScoreParts<number | null>>;
	explanation: {
		matched_skills: string[];
		missing_skills: string[];
		candidate_years: number | null;
		required_years: number | null;
		candidate_education: EducationLevel | null;
		required_education: EducationLevel | null;
		similarity: number | null;
	};
	scored_at: string;
};

export type ApplicantScreeningDto = {
	state: ScreeningState;
	score: ApplicationScoreDto | null;
	profile: ResumeProfileDto | null;
	candidate_profile: CandidateProfileDto;
};

export type ResumeProfileStatusDto = {
	state: ScreeningState;
	profile: ResumeProfileDto | null;
};

export function toResumeProfile(dto: ResumeProfileDto): ResumeProfile {
	return {
		skills: dto.skills,
		experiences: dto.experiences,
		education: dto.education,
		highestEducation: dto.highest_education,
		totalExperienceYears: dto.total_experience_years,
		parsedAt: dto.parsed_at,
	};
}

export function toApplicationScore(dto: ApplicationScoreDto): ApplicationScore {
	return {
		overall: dto.overall,
		parts: {
			skills: dto.skills,
			experience: dto.experience,
			education: dto.education,
			semantic: dto.semantic,
		},
		weights: {
			skills: dto.weights.skills ?? null,
			experience: dto.weights.experience ?? null,
			education: dto.weights.education ?? null,
			semantic: dto.weights.semantic ?? null,
		},
		explanation: {
			matchedSkills: dto.explanation.matched_skills,
			missingSkills: dto.explanation.missing_skills,
			candidateYears: dto.explanation.candidate_years,
			requiredYears: dto.explanation.required_years,
			candidateEducation: dto.explanation.candidate_education,
			requiredEducation: dto.explanation.required_education,
		},
		scoredAt: dto.scored_at,
	};
}

export const screeningApi = {
	async getApplicantScreening(
		applicantId: string,
	): Promise<ApplicantScreening> {
		const { data } = await apiClient.get<ApplicantScreeningDto>(
			`/recruiter/applications/${encodeURIComponent(applicantId)}/screening`,
		);
		return {
			state: data.state,
			score: data.score ? toApplicationScore(data.score) : null,
			profile: data.profile ? toResumeProfile(data.profile) : null,
			candidateProfile: toCandidateProfile(data.candidate_profile),
		};
	},

	async getResumeProfile(resumeId: string): Promise<ResumeProfileStatus> {
		const { data } = await apiClient.get<ResumeProfileStatusDto>(
			`/resumes/${encodeURIComponent(resumeId)}/profile`,
		);
		return {
			state: data.state,
			profile: data.profile ? toResumeProfile(data.profile) : null,
		};
	},
};
