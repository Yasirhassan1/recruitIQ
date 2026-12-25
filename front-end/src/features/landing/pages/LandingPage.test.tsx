import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PATHS, registerPath } from "../../../app/paths";
import { renderRoute } from "../../../test/renderWithProviders";
import { AUDIENCES, FEATURES, NAV_LINKS, PIPELINE_STAGES } from "../content";

async function renderLanding() {
	const rendered = renderRoute(PATHS.home);
	await screen.findByRole("heading", { level: 1, name: /hire on evidence/i });
	return rendered;
}

function link(name: string | RegExp, scope: HTMLElement = document.body) {
	return within(scope).getByRole("link", { name });
}

describe("LandingPage", () => {
	it("leads with the value proposition and a way in for each role", async () => {
		await renderLanding();

		expect(link("Start hiring")).toHaveAttribute(
			"href",
			registerPath("recruiter"),
		);
		expect(link("Find a job")).toHaveAttribute(
			"href",
			registerPath("candidate"),
		);
	});

	it("links the header to every section, and each section exists", async () => {
		await renderLanding();
		const nav = screen.getByRole("navigation", { name: "Page sections" });

		for (const { label, sectionId } of NAV_LINKS) {
			expect(link(label, nav)).toHaveAttribute("href", `#${sectionId}`);
			expect(document.getElementById(sectionId)).not.toBeNull();
		}
	});

	it("offers sign in and account creation in the header", async () => {
		await renderLanding();
		const header = screen.getByRole("banner");

		expect(link("Sign in", header)).toHaveAttribute("href", PATHS.login);
		expect(link("Get started", header)).toHaveAttribute("href", PATHS.register);
		expect(link("RecruitIQ home", header)).toHaveAttribute("href", PATHS.home);
	});

	it("names every feature and every hiring stage shown", async () => {
		await renderLanding();

		for (const feature of FEATURES) {
			expect(
				screen.getByRole("heading", { name: feature.title }),
			).toBeInTheDocument();
		}
		const stages = screen.getByRole("list", { name: "Hiring stages" });
		expect(
			within(stages)
				.getAllByRole("listitem")
				.map((item) => item.textContent),
		).toEqual([...PIPELINE_STAGES]);
	});

	it.each(AUDIENCES)(
		"has a card for $eyebrow that joins as a $role",
		async (audience) => {
			await renderLanding();
			const card = screen.getByRole("article", { name: audience.title });

			for (const point of audience.points) {
				expect(within(card).getByText(point)).toBeInTheDocument();
			}
			expect(link(audience.cta, card)).toHaveAttribute(
				"href",
				registerPath(audience.role),
			);
		},
	);

	it("labels the product illustration as an example", async () => {
		await renderLanding();

		expect(
			screen.getByRole("img", { name: /^Example: a ranked shortlist/ }),
		).toBeInTheDocument();
	});

	it.each([
		["recruiter", "Join as a recruiter"],
		["candidate", "Join as a candidate"],
	] as const)(
		"opens registration with the %s account type chosen",
		async (role, cta) => {
			const { router, user } = await renderLanding();
			const band = screen.getByRole("region", {
				name: "Ready to hire on evidence?",
			});

			await user.click(link(cta, band));

			await screen.findByRole("heading", { name: "Create your account" });
			expect(router.state.location.search).toBe(`?role=${role}`);
			expect(
				screen.getByRole("button", { name: new RegExp(role, "i") }),
			).toHaveAttribute("aria-pressed", "true");
		},
	);
});
