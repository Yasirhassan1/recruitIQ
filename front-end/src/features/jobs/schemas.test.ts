import { describe, expect, it } from "vitest";
import {
	addSkill,
	EMPTY_JOB_FORM,
	formValuesToJobInput,
	type JobFormValues,
	jobFormSchema,
	jobToFormValues,
	MAX_SKILLS,
	SKILL_MAX_LENGTH,
} from "./schemas";
import type { JobInput } from "./types";

const validValues: JobFormValues = {
	...EMPTY_JOB_FORM,
	title: "Frontend Engineer",
	description: "Build and maintain the recruiter dashboard with React.",
};

function errorsFor(values: Partial<JobFormValues>) {
	const result = jobFormSchema.safeParse({ ...validValues, ...values });
	return result.success ? {} : result.error.flatten().fieldErrors;
}

describe("jobFormSchema", () => {
	it("accepts a complete job", () => {
		expect(jobFormSchema.safeParse(validValues).success).toBe(true);
	});

	it.each([
		["title", { title: "  ab  " }, "Title must be at least 3 characters"],
		[
			"title",
			{ title: "x".repeat(151) },
			"Title must be at most 150 characters",
		],
		[
			"description",
			{ description: "Too short" },
			"Description must be at least 30 characters",
		],
		[
			"description",
			{ description: "x".repeat(20_001) },
			"Description must be at most 20,000 characters",
		],
		[
			"location",
			{ location: "x".repeat(121) },
			"Location must be at most 120 characters",
		],
		[
			"minExperienceYears",
			{ minExperienceYears: "1.5" },
			"Enter a whole number of years",
		],
		[
			"minExperienceYears",
			{ minExperienceYears: "-1" },
			"Enter a whole number of years",
		],
		[
			"minExperienceYears",
			{ minExperienceYears: "51" },
			"Enter at most 50 years",
		],
		[
			"requiredSkills",
			{
				requiredSkills: Array.from(
					{ length: MAX_SKILLS + 1 },
					(_, i) => `skill${i}`,
				),
			},
			`Add at most ${MAX_SKILLS} skills`,
		],
	] as const)("rejects an invalid %s", (field, values, message) => {
		expect(errorsFor(values)[field]).toContain(message);
	});

	it("rejects values outside the employment and workplace enums", () => {
		const errors = errorsFor({
			employmentType: "freelance" as JobFormValues["employmentType"],
			workplaceType: "moon" as JobFormValues["workplaceType"],
		});
		expect(errors.employmentType).toContain("Choose an employment type");
		expect(errors.workplaceType).toContain("Choose a workplace type");
	});

	it("accepts each education level, or none", () => {
		expect(errorsFor({ requiredEducation: "" })).toEqual({});
		expect(errorsFor({ requiredEducation: "doctorate" })).toEqual({});
		expect(
			jobFormSchema.safeParse({ ...validValues, requiredEducation: "phd" })
				.success,
		).toBe(false);
	});

	it("allows the optional fields to be blank and the boundaries to be used", () => {
		expect(errorsFor({ location: "", minExperienceYears: "" })).toEqual({});
		expect(errorsFor({ minExperienceYears: "0" })).toEqual({});
		expect(errorsFor({ minExperienceYears: "50" })).toEqual({});
		expect(errorsFor({ title: "abc" })).toEqual({});
	});
});

describe("form value conversion", () => {
	const job: JobInput = {
		title: "Data Analyst",
		description: "Analyse hiring data and report on funnel metrics weekly.",
		location: null,
		employmentType: "contract",
		workplaceType: "remote",
		requiredSkills: ["SQL"],
		minExperienceYears: null,
		requiredEducation: null,
	};

	it("turns a job into form values, with nulls as empty text", () => {
		expect(jobToFormValues(job)).toEqual({
			title: "Data Analyst",
			description: job.description,
			location: "",
			employmentType: "contract",
			workplaceType: "remote",
			requiredSkills: ["SQL"],
			minExperienceYears: "",
			requiredEducation: "",
		});
		expect(
			jobToFormValues({ ...job, minExperienceYears: 0 }).minExperienceYears,
		).toBe("0");
	});

	it("round-trips a job through the form unchanged", () => {
		expect(formValuesToJobInput(jobToFormValues(job))).toEqual(job);
		const full: JobInput = {
			...job,
			location: "Gilgit",
			minExperienceYears: 3,
			requiredEducation: "master",
		};
		expect(formValuesToJobInput(jobToFormValues(full))).toEqual(full);
	});

	it("trims text and sends blank optional fields as null", () => {
		expect(
			formValuesToJobInput({
				...validValues,
				title: "  Frontend Engineer ",
				location: "   ",
				minExperienceYears: " 0 ",
				requiredEducation: "",
			}),
		).toMatchObject({
			title: "Frontend Engineer",
			location: null,
			minExperienceYears: 0,
			requiredEducation: null,
		});
	});
});

describe("addSkill", () => {
	it("appends a trimmed skill without mutating the input", () => {
		const skills = ["React"];
		expect(addSkill(skills, "  TypeScript ")).toEqual(["React", "TypeScript"]);
		expect(skills).toEqual(["React"]);
	});

	it("ignores blanks and case-insensitive duplicates", () => {
		expect(addSkill(["React"], "   ")).toEqual(["React"]);
		expect(addSkill(["React"], "react")).toEqual(["React"]);
	});

	it("cuts a skill to the maximum length", () => {
		const [skill] = addSkill([], "x".repeat(SKILL_MAX_LENGTH + 10));
		expect(skill).toHaveLength(SKILL_MAX_LENGTH);
	});
});
