import { z } from "zod";
import { EDUCATION_LEVELS } from "../screening/types";
import { EMPLOYMENT_TYPES, type JobInput, WORKPLACE_TYPES } from "./types";

// Mirrors app/schemas/job.py so recruiters see errors before a round trip.
export const TITLE_MIN_LENGTH = 3;
export const TITLE_MAX_LENGTH = 150;
export const DESCRIPTION_MIN_LENGTH = 30;
export const DESCRIPTION_MAX_LENGTH = 20_000;
export const LOCATION_MAX_LENGTH = 120;
export const SKILL_MAX_LENGTH = 50;
export const MAX_SKILLS = 30;
export const MAX_EXPERIENCE_YEARS = 50;

export const jobFormSchema = z.object({
	title: z
		.string()
		.trim()
		.min(
			TITLE_MIN_LENGTH,
			`Title must be at least ${TITLE_MIN_LENGTH} characters`,
		)
		.max(
			TITLE_MAX_LENGTH,
			`Title must be at most ${TITLE_MAX_LENGTH} characters`,
		),
	employmentType: z.enum(EMPLOYMENT_TYPES, {
		error: "Choose an employment type",
	}),
	workplaceType: z.enum(WORKPLACE_TYPES, { error: "Choose a workplace type" }),
	location: z
		.string()
		.trim()
		.max(
			LOCATION_MAX_LENGTH,
			`Location must be at most ${LOCATION_MAX_LENGTH} characters`,
		),
	// Kept as text because that is what the input holds; converted on submit.
	minExperienceYears: z
		.string()
		.trim()
		.regex(/^\d*$/, "Enter a whole number of years")
		.refine(
			(value) => value === "" || Number(value) <= MAX_EXPERIENCE_YEARS,
			`Enter at most ${MAX_EXPERIENCE_YEARS} years`,
		),
	// "" while the select shows "Not required".
	requiredEducation: z.union([z.enum(EDUCATION_LEVELS), z.literal("")]),
	requiredSkills: z
		.array(z.string().trim().min(1).max(SKILL_MAX_LENGTH))
		.max(MAX_SKILLS, `Add at most ${MAX_SKILLS} skills`),
	description: z
		.string()
		.trim()
		.min(
			DESCRIPTION_MIN_LENGTH,
			`Description must be at least ${DESCRIPTION_MIN_LENGTH} characters`,
		)
		.max(
			DESCRIPTION_MAX_LENGTH,
			`Description must be at most ${DESCRIPTION_MAX_LENGTH.toLocaleString()} characters`,
		),
});

export type JobFormValues = z.infer<typeof jobFormSchema>;

export const EMPTY_JOB_FORM: JobFormValues = {
	title: "",
	employmentType: "full_time",
	workplaceType: "on_site",
	location: "",
	minExperienceYears: "",
	requiredEducation: "",
	requiredSkills: [],
	description: "",
};

export function jobToFormValues(job: JobInput): JobFormValues {
	return {
		title: job.title,
		employmentType: job.employmentType,
		workplaceType: job.workplaceType,
		location: job.location ?? "",
		minExperienceYears:
			job.minExperienceYears === null ? "" : String(job.minExperienceYears),
		requiredEducation: job.requiredEducation ?? "",
		requiredSkills: job.requiredSkills,
		description: job.description,
	};
}

export function formValuesToJobInput(values: JobFormValues): JobInput {
	return {
		title: values.title.trim(),
		employmentType: values.employmentType,
		workplaceType: values.workplaceType,
		location: values.location.trim() || null,
		minExperienceYears:
			values.minExperienceYears.trim() === ""
				? null
				: Number(values.minExperienceYears),
		requiredEducation: values.requiredEducation || null,
		requiredSkills: values.requiredSkills,
		description: values.description.trim(),
	};
}

/** Adds a skill unless it is blank or already present (case-insensitive). */
export function addSkill(
	skills: readonly string[],
	candidate: string,
): string[] {
	const skill = candidate.trim().slice(0, SKILL_MAX_LENGTH);
	const exists = skills.some((s) => s.toLowerCase() === skill.toLowerCase());
	return skill && !exists ? [...skills, skill] : [...skills];
}
