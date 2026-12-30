import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { CandidateProfileInput } from "../types";
import {
	CandidateContact,
	displayAddress,
	safeWebHref,
} from "./CandidateContact";

const EMPTY: CandidateProfileInput = {
	headline: null,
	location: null,
	phone: null,
	linkedinUrl: null,
	websiteUrl: null,
};

describe("safeWebHref", () => {
	it.each([
		["https://cara.dev", "https://cara.dev/"],
		["http://cara.dev/work", "http://cara.dev/work"],
	])("links %j", (value, href) => {
		expect(safeWebHref(value)).toBe(href);
	});

	it.each(["javascript:alert(1)", "data:text/html,hi", "cara.dev", ""])(
		"refuses to link %j",
		(value) => {
			expect(safeWebHref(value)).toBeNull();
		},
	);
});

describe("displayAddress", () => {
	it.each([
		["https://www.linkedin.com/in/cara/", "linkedin.com/in/cara"],
		["http://cara.dev", "cara.dev"],
	])("%j reads as %j", (value, shown) => {
		expect(displayAddress(value)).toBe(shown);
	});
});

describe("CandidateContact", () => {
	it("shows only the email when the profile is empty", () => {
		render(<CandidateContact profile={EMPTY} email="cara@example.com" />);

		const list = screen.getByRole("list", { name: "Contact details" });
		expect(within(list).getAllByRole("listitem")).toHaveLength(1);
		expect(
			within(list).getByRole("link", { name: "cara@example.com" }),
		).toHaveAttribute("href", "mailto:cara@example.com");
	});

	it("links the phone and the web addresses, opening the latter in a new tab", () => {
		render(
			<CandidateContact
				email="cara@example.com"
				profile={{
					headline: "Frontend engineer",
					location: "Skardu",
					phone: "+92 (300) 123-4567",
					linkedinUrl: "https://www.linkedin.com/in/cara",
					websiteUrl: "https://cara.dev",
				}}
			/>,
		);

		expect(screen.getByText("Frontend engineer")).toBeVisible();
		expect(screen.getByText("Skardu")).toBeVisible();
		expect(
			screen.getByRole("link", { name: "+92 (300) 123-4567" }),
		).toHaveAttribute("href", "tel:+923001234567");
		const linkedIn = screen.getByRole("link", {
			name: "LinkedIn: linkedin.com/in/cara (opens in a new tab)",
		});
		expect(linkedIn).toHaveAttribute(
			"href",
			"https://www.linkedin.com/in/cara",
		);
		expect(linkedIn).toHaveAttribute("target", "_blank");
		expect(linkedIn).toHaveAttribute("rel", "noopener noreferrer");
		expect(
			screen.getByRole("link", {
				name: "Website: cara.dev (opens in a new tab)",
			}),
		).toHaveAttribute("href", "https://cara.dev/");
	});

	it("shows an address that is not http(s) as text, never as a link", () => {
		render(
			<CandidateContact
				email="cara@example.com"
				profile={{ ...EMPTY, websiteUrl: "javascript:alert(1)" }}
			/>,
		);

		expect(screen.getByText("javascript:alert(1)")).toBeVisible();
		expect(screen.getAllByRole("link")).toHaveLength(1);
	});
});
