import { describe, expect, it } from "vitest";
import {
	getRoleHomePath,
	isSafeRedirectPath,
	JOB_DETAILS_ROUTE,
	JOB_EDIT_ROUTE,
	jobDetailsPath,
	jobEditPath,
	PATHS,
	registerPath,
} from "./paths";

describe("registerPath", () => {
	it("links to the plain register page without a role", () => {
		expect(registerPath()).toBe("/register");
	});

	it.each(["candidate", "recruiter"] as const)(
		"preselects the %s account type",
		(role) => {
			expect(registerPath(role)).toBe(`/register?role=${role}`);
		},
	);
});

describe("getRoleHomePath", () => {
	it("maps each role to its portal", () => {
		expect(getRoleHomePath("recruiter")).toBe(PATHS.recruiterHome);
		expect(getRoleHomePath("candidate")).toBe(PATHS.candidateHome);
	});
});

describe("isSafeRedirectPath", () => {
	it.each(["/", "/candidate", "/recruiter?tab=jobs"])("accepts %s", (path) => {
		expect(isSafeRedirectPath(path)).toBe(true);
	});

	it.each([
		"//evil.example",
		"https://evil.example",
		"javascript:alert(1)",
		"candidate",
		"",
		undefined,
		null,
		42,
	])("rejects %s", (path) => {
		expect(isSafeRedirectPath(path)).toBe(false);
	});
});

describe("jobEditPath", () => {
	it("builds the edit route for a job", () => {
		expect(jobEditPath("abc-123")).toBe("/recruiter/jobs/abc-123/edit");
		expect(JOB_EDIT_ROUTE.replace(":jobId", "abc-123")).toBe(
			jobEditPath("abc-123"),
		);
	});

	it("encodes the id so it cannot change the path", () => {
		expect(jobEditPath("../a b?x")).toBe("/recruiter/jobs/..%2Fa%20b%3Fx/edit");
	});
});

describe("jobDetailsPath", () => {
	it("builds the job board route for a job, encoding the id", () => {
		expect(jobDetailsPath("abc")).toBe("/candidate/jobs/abc");
		expect(JOB_DETAILS_ROUTE.replace(":jobId", "abc")).toBe(
			jobDetailsPath("abc"),
		);
		expect(jobDetailsPath("a/b")).toBe("/candidate/jobs/a%2Fb");
	});
});
